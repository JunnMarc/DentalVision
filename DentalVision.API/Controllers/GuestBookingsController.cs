using System.Globalization;
using System.ComponentModel.DataAnnotations;
using System.Data;
using System.Security.Cryptography;
using DentalVision.Application.Interfaces;
using DentalVision.Domain.Entities;
using DentalVision.Domain.Enums;
using DentalVision.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace DentalVision.API.Controllers;

[ApiController]
[AllowAnonymous]
[EnableRateLimiting("guest-booking")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
[Route("api/guest-bookings")]
public class GuestBookingsController(DentalVisionDbContext db, ITenantProvider tenant, IConfiguration config) : ControllerBase
{
    private static readonly TimeSpan ClinicOffset = TimeSpan.FromHours(8);
    private const int SlotMinutes = 30;
    private const int AdvanceDays = 60;

    [HttpGet("options")]
    public async Task<IActionResult> Options(CancellationToken cancellationToken)
    {
        var clinic = await GetClinic(cancellationToken);
        if (clinic is null) return ClinicUnavailable();

        var taxRate = await GetTaxRate(cancellationToken);
        var services = await db.Services.AsNoTracking().Where(s => s.Price >= 0)
            .OrderBy(s => s.ServiceName)
            .Select(s => new { s.Id, s.ServiceName, s.Description, s.Price })
            .ToListAsync(cancellationToken);

        var today = DateOnly.FromDateTime(ClinicNow().DateTime);
        return Ok(new
        {
            clinic = clinic.Name,
            services = services.Select(s => new
            {
                s.Id, s.ServiceName, s.Description, s.Price,
                tax = ServiceTax(s.Price, taxRate),
                total = s.Price + ServiceTax(s.Price, taxRate)
            }),
            today,
            lastDate = today.AddDays(AdvanceDays)
        });
    }

    [HttpGet("availability")]
    public async Task<IActionResult> Availability([FromQuery, Required] DateOnly? date, CancellationToken cancellationToken)
    {
        if (await GetClinic(cancellationToken) is null) return ClinicUnavailable();
        var day = date.GetValueOrDefault();
        if (!IsBookableDate(day))
            return BadRequest(new { message = "Choose a date within the available booking period." });

        var (open, close) = Hours(day);
        var dentists = await GetActiveDentists(cancellationToken);
        var visits = await ReservedVisits(open, close, cancellationToken);
        var slots = new List<DateTimeOffset>();
        for (var start = open; start.AddMinutes(SlotMinutes) <= close; start = start.AddMinutes(SlotMinutes))
        {
            if (start > ClinicNow().DateTime && dentists.Any(id => IsFree(visits, id, start)))
                slots.Add(new DateTimeOffset(start, ClinicOffset));
        }
        return Ok(slots);
    }

    [HttpPost]
    public async Task<IActionResult> Book(CreateGuestBooking request, CancellationToken cancellationToken)
    {
        var clinic = await GetClinic(cancellationToken);
        if (clinic is null) return ClinicUnavailable();
        if (request.RequestId == Guid.Empty ||
            request.PaymentMethod is not (PaymentMethod.Cash or PaymentMethod.Card) ||
            !request.Phone.Any(char.IsDigit))
            return BadRequest(new { message = "Check your contact details and choose a payment method." });

        var email = request.Email.Trim().ToLowerInvariant();
        var previous = await BookingDetails().SingleOrDefaultAsync(b => b.Id == request.RequestId, cancellationToken);
        if (previous is not null)
            return previous.Email == email ? Ok(Summary(previous)) : UnavailableSlot();

        var start = request.StartsAt.ToOffset(ClinicOffset).DateTime;
        var day = DateOnly.FromDateTime(start);
        if (!IsBookableDate(day) || start <= ClinicNow().DateTime)
            return BadRequest(new { message = "Choose a future appointment time." });

        var (open, close) = Hours(day);
        if (start < open || start.AddMinutes(SlotMinutes) > close ||
            (start - open).Ticks % TimeSpan.FromMinutes(SlotMinutes).Ticks != 0)
            return BadRequest(new { message = "Choose an available appointment slot." });

        try
        {
            await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
            var service = await db.Services.AsNoTracking().SingleOrDefaultAsync(s => s.Id == request.ServiceId, cancellationToken);
            var tax = service is null ? 0 : ServiceTax(service.Price, await GetTaxRate(cancellationToken));
            if (service is null || service.Price < 0 || service.Price + tax != request.QuotedPrice)
                return Conflict(new { message = "The service or its price changed. Reload the booking options and review the current price." });

            var dentists = await GetActiveDentists(cancellationToken);
            var visits = await ReservedVisits(start, start.AddMinutes(SlotMinutes), cancellationToken);
            var dentistId = dentists.FirstOrDefault(id => IsFree(visits, id, start));
            if (dentistId == 0) return UnavailableSlot();

            var reference = "DV-" + Convert.ToHexString(RandomNumberGenerator.GetBytes(10));
            var patient = new Patient
            {
                FirstName = request.FirstName.Trim(),
                LastName = request.LastName.Trim(),
                Phone = request.Phone.Trim(),
                PatientCode = "PAT-" + reference[3..]
            };
            var appointment = new Appointment
            {
                Patient = patient,
                DentistId = dentistId,
                AppointmentDate = start,
                Status = AppointmentStatus.Requested,
                Reason = service.ServiceName
            };
            var invoice = new Invoice
            {
                Patient = patient,
                Appointment = appointment,
                TotalAmount = service.Price,
                TaxAmount = tax,
                GrandTotal = service.Price + tax,
                BalanceDue = service.Price + tax,
                PaymentStatus = service.Price == 0 ? PaymentStatus.Paid : PaymentStatus.Unpaid,
                Items = new List<InvoiceItem>
                {
                    new() { ServiceId = service.Id, Description = service.ServiceName,
                        Quantity = 1, UnitPrice = service.Price, LineTotal = service.Price }
                }
            };
            var booking = new GuestBooking
            {
                Id = request.RequestId, Invoice = invoice, Reference = reference, Email = email,
                PaymentMethod = request.PaymentMethod
            };
            db.GuestBookings.Add(booking);
            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return StatusCode(StatusCodes.Status201Created, Summary(booking));
        }
        catch (SqlException ex) when (ex.Number is 1205 or 2601 or 2627)
        {
            return UnavailableSlot();
        }
        catch (DbUpdateException ex) when (ex.InnerException is SqlException { Number: 1205 or 2601 or 2627 })
        {
            return UnavailableSlot();
        }
    }

    [HttpPost("track")]
    public async Task<IActionResult> Track(TrackGuestBooking request, CancellationToken cancellationToken)
    {
        if (await GetClinic(cancellationToken, requireBilling: false) is null) return ClinicUnavailable();
        var reference = request.Reference.Trim().ToUpperInvariant();
        var email = request.Email.Trim().ToLowerInvariant();
        var booking = await BookingDetails().SingleOrDefaultAsync(
            b => b.Reference == reference && b.Email == email, cancellationToken);
        return booking is null
            ? NotFound(new { message = "No booking matches that reference and email address." })
            : Ok(Summary(booking));
    }

    private IQueryable<GuestBooking> BookingDetails() => db.GuestBookings.AsNoTracking()
        .Include(b => b.Invoice).ThenInclude(i => i.Appointment)
        .Include(b => b.Invoice).ThenInclude(i => i.Items)
        .Include(b => b.Invoice).ThenInclude(i => i.Payments)
        .AsSplitQuery();

    private static object Summary(GuestBooking booking)
    {
        var invoice = booking.Invoice;
        var appointment = invoice.Appointment!;
        return new
        {
            booking.Reference,
            service = invoice.Items.First().Description,
            startsAt = new DateTimeOffset(DateTime.SpecifyKind(appointment.AppointmentDate, DateTimeKind.Unspecified), ClinicOffset),
            appointmentStatus = appointment.Status,
            paymentMethod = booking.PaymentMethod,
            paymentStatus = invoice.PaymentStatus,
            invoice.TotalAmount,
            invoice.DiscountAmount,
            invoice.TaxAmount,
            invoice.GrandTotal,
            invoice.BalanceDue,
            receipts = invoice.Payments.OrderBy(p => p.PaymentDate).Select(p => new
            {
                reference = $"PAY-{p.Id:000000}",
                paidAt = DateTime.SpecifyKind(p.PaymentDate, DateTimeKind.Utc),
                amount = p.AmountPaid,
                method = p.PaymentMethod
            }).ToArray()
        };
    }

    private async Task<Tenant?> GetClinic(CancellationToken cancellationToken, bool requireBilling = true)
    {
        var tenantId = tenant.GetTenantId();
        return tenantId.HasValue
            ? await db.Tenants.AsNoTracking().FirstOrDefaultAsync(
                t => t.Id == tenantId.Value && t.IsActive && (!requireBilling || t.EnableBilling) && t.Slug != "system", cancellationToken)
            : null;
    }

    private async Task<decimal> GetTaxRate(CancellationToken cancellationToken)
    {
        var value = await db.ClinicSettings.AsNoTracking()
            .Where(s => s.SettingKey == "TaxRate").Select(s => s.SettingValue)
            .FirstOrDefaultAsync(cancellationToken);
        return decimal.TryParse(value, NumberStyles.Number, CultureInfo.InvariantCulture, out var rate)
            && rate is >= 0 and <= 1 ? rate : 0;
    }

    private static decimal ServiceTax(decimal price, decimal rate) =>
        Math.Round(price * rate, 2, MidpointRounding.AwayFromZero);

    private Task<List<int>> GetActiveDentists(CancellationToken cancellationToken) => db.Dentists.AsNoTracking()
        .Where(d => d.User.IsActive && d.User.Role == UserRole.Dentist)
        .OrderBy(d => d.Id).Select(d => d.Id).ToListAsync(cancellationToken);

    private Task<List<ReservedVisit>> ReservedVisits(DateTime start, DateTime end, CancellationToken cancellationToken)
    {
        var earliest = start.AddMinutes(-SlotMinutes);
        return db.Appointments.AsNoTracking()
            .Where(a => a.AppointmentDate > earliest && a.AppointmentDate < end
                && a.Status != AppointmentStatus.Cancelled && a.Status != AppointmentStatus.NoShow)
            .Select(a => new ReservedVisit(a.DentistId, a.AppointmentDate)).ToListAsync(cancellationToken);
    }

    private static bool IsFree(IEnumerable<ReservedVisit> visits, int dentistId, DateTime start) =>
        !visits.Any(v => v.DentistId == dentistId && Math.Abs((v.StartsAt - start).TotalMinutes) < SlotMinutes);

    private (DateTime Open, DateTime Close) Hours(DateOnly day)
    {
        var open = Math.Clamp(config.GetValue("GuestBooking:OpenHour", 9), 0, 23);
        var close = Math.Clamp(config.GetValue("GuestBooking:CloseHour", 17), open + 1, 24);
        return (day.ToDateTime(TimeOnly.MinValue).AddHours(open), day.ToDateTime(TimeOnly.MinValue).AddHours(close));
    }

    private static DateTimeOffset ClinicNow() => DateTimeOffset.UtcNow.ToOffset(ClinicOffset);

    private static bool IsBookableDate(DateOnly date)
    {
        var today = DateOnly.FromDateTime(ClinicNow().DateTime);
        return date >= today && date <= today.AddDays(AdvanceDays);
    }

    private NotFoundObjectResult ClinicUnavailable() => NotFound(new { message = "Guest booking is unavailable for this clinic." });
    private ConflictObjectResult UnavailableSlot() => Conflict(new { message = "The time is no longer available. Choose another time or retry to check whether your booking was saved." });
    private sealed record ReservedVisit(int DentistId, DateTime StartsAt);
}

public sealed record CreateGuestBooking(
    Guid RequestId,
    [Range(1, int.MaxValue)] int ServiceId,
    DateTimeOffset StartsAt,
    [Required, StringLength(80)] string FirstName,
    [Required, StringLength(80)] string LastName,
    [Required, EmailAddress, StringLength(254)] string Email,
    [Required, Phone, StringLength(32)] string Phone,
    decimal QuotedPrice,
    PaymentMethod PaymentMethod);

public sealed record TrackGuestBooking(
    [Required, RegularExpression("(?i)^DV-[0-9A-F]{20}$")] string Reference,
    [Required, EmailAddress, StringLength(254)] string Email);
