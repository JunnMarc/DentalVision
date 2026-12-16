using DentalVision.Domain.Enums;

namespace DentalVision.Domain.Entities;

public class GuestBooking : ITenantEntity
{
    public Guid Id { get; set; }
    public int TenantId { get; set; }
    public int InvoiceId { get; set; }
    public string Reference { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public PaymentMethod PaymentMethod { get; set; }

    public Invoice Invoice { get; set; } = null!;
}
