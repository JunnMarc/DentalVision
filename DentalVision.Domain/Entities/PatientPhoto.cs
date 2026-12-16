namespace DentalVision.Domain.Entities;

public class PatientPhoto : ITenantEntity
{
    public int UserId { get; set; }
    public int TenantId { get; set; }
    public byte[] Image { get; set; } = Array.Empty<byte>();
}
