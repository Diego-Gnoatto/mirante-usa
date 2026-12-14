import type { TenantConfig } from "../types";

export function isOriginAllowed(
  originHeader: string | null,
  requestUrl: URL,
  tenant: TenantConfig
): boolean {
  // Same-origin requests (e.g. /demo hosted by the Worker itself) or server-to-server without Origin
  if (!originHeader) {
    return true;
  }

  let normalizedOrigin: string;
  try {
    normalizedOrigin = new URL(originHeader).origin.toLowerCase();
  } catch {
    return false;
  }

  if (normalizedOrigin === requestUrl.origin.toLowerCase()) {
    return true;
  }

  return tenant.allowed_domains.some((domain) => {
    try {
      return new URL(domain).origin.toLowerCase() === normalizedOrigin;
    } catch {
      return domain.toLowerCase() === normalizedOrigin;
    }
  });
}

export function buildCorsHeaders(
  originHeader: string | null,
  requestUrl: URL,
  tenant: TenantConfig
): Record<string, string> {
  const allowed = isOriginAllowed(originHeader, requestUrl, tenant);
  const allowOrigin =
    allowed && originHeader ? originHeader : requestUrl.origin;

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}
