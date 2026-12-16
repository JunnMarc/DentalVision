using System.Collections.Concurrent;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using DentalVision.Infrastructure.Persistence;
using System.Linq;

namespace DentalVision.API.Middleware
{
    public class MultiTenantMiddleware
    {
        private readonly RequestDelegate _next;
        private static readonly ConcurrentDictionary<string, (int Id, string Slug, bool IsActive)> _tenantCache = new();

        public MultiTenantMiddleware(RequestDelegate next)
        {
            _next = next;
        }

        public async Task InvokeAsync(HttpContext context)
        {
            string? tenantSlug = null;
            if (context.Request.Headers.TryGetValue("X-Tenant-Slug", out var headerValues))
            {
                tenantSlug = headerValues.FirstOrDefault();
            }

            var path = context.Request.Path.Value?.ToLower();
            if (string.IsNullOrEmpty(tenantSlug) && path != null && 
                (path.Contains("/auth/login") || path.Contains("/auth/register") || path.Contains("/auth/register-clinic")
                    || context.Request.Path.StartsWithSegments("/api/guest-bookings")))
            {
                tenantSlug = "default";
            }

            if (!string.IsNullOrEmpty(tenantSlug))
            {
                var normalizedSlug = tenantSlug.ToLower();

                if (!_tenantCache.TryGetValue(normalizedSlug, out var cachedTenant))
                {
                    var dbContext = context.RequestServices.GetRequiredService<DentalVisionDbContext>();
                    var tenant = await dbContext.Tenants
                        .AsNoTracking()
                        .FirstOrDefaultAsync(t => t.Slug.ToLower() == normalizedSlug);

                    if (tenant != null)
                    {
                        cachedTenant = (tenant.Id, tenant.Slug, tenant.IsActive);
                        _tenantCache[normalizedSlug] = cachedTenant;
                    }
                }

                if (cachedTenant != default)
                {
                    if (!cachedTenant.IsActive)
                    {
                        context.Response.StatusCode = StatusCodes.Status403Forbidden;
                        await context.Response.WriteAsync("The requested dental clinic is suspended.");
                        return;
                    }

                    context.Items["TenantId"] = cachedTenant.Id;
                    context.Items["TenantSlug"] = cachedTenant.Slug;
                }
                else
                {
                    if (tenantSlug != "default")
                    {
                        context.Response.StatusCode = StatusCodes.Status404NotFound;
                        await context.Response.WriteAsync($"Dental clinic '{tenantSlug}' not found.");
                        return;
                    }
                }
            }

            await _next(context);
        }
    }
}
