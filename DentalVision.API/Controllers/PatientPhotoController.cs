using System.Security.Claims;
using DentalVision.Application.Interfaces;
using DentalVision.Domain.Entities;
using DentalVision.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SkiaSharp;

namespace DentalVision.API.Controllers;

[ApiController]
[Authorize(Roles = "Patient")]
[Route("api/patients/my-profile/photo")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class PatientPhotoController(DentalVisionDbContext db, ITenantProvider tenant) : ControllerBase
{
    private bool TryGetAccount(out int userId) =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out userId)
        && int.TryParse(User.FindFirstValue("TenantId"), out var tenantId)
        && tenantId == tenant.GetTenantId();

    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        if (!TryGetAccount(out var userId)) return Forbid();

        var image = await db.PatientPhotos.Where(p => p.UserId == userId)
            .Select(p => p.Image).SingleOrDefaultAsync(ct);
        return image == null ? NoContent() : File(image, "image/jpeg");
    }

    [HttpPut]
    [RequestSizeLimit(1024 * 1024)]
    public async Task<IActionResult> Save([FromForm] IFormFile photo, CancellationToken ct)
    {
        if (!TryGetAccount(out var userId)) return Forbid();

        // The editor submits only the square crop. Check decoded dimensions before allocating pixels.
        using var stream = photo.OpenReadStream();
        using var codec = SKCodec.Create(stream);
        if (codec == null || codec.EncodedFormat != SKEncodedImageFormat.Jpeg
            || codec.Info.Width != codec.Info.Height || codec.Info.Width is < 1 or > 512)
            return BadRequest(new { message = "Choose a valid square photo up to 512 pixels wide." });

        using var bitmap = SKBitmap.Decode(codec);
        if (bitmap == null) return BadRequest(new { message = "The image could not be read." });
        using var jpeg = bitmap.Encode(SKEncodedImageFormat.Jpeg, 92);
        var record = await db.PatientPhotos.SingleOrDefaultAsync(p => p.UserId == userId, ct);
        if (record == null)
        {
            record = new PatientPhoto { UserId = userId };
            db.PatientPhotos.Add(record);
        }
        record.Image = jpeg.ToArray();
        await db.SaveChangesAsync(ct);
        return File(record.Image, "image/jpeg");
    }

    [HttpDelete]
    public async Task<IActionResult> Remove(CancellationToken ct)
    {
        if (!TryGetAccount(out var userId)) return Forbid();

        var record = await db.PatientPhotos.SingleOrDefaultAsync(p => p.UserId == userId, ct);
        if (record != null)
        {
            db.PatientPhotos.Remove(record);
            await db.SaveChangesAsync(ct);
        }
        return NoContent();
    }
}
