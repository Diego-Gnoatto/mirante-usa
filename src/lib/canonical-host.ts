export const CANONICAL_HOST = "miranteusa.com.br";
export const WWW_HOST = "www.miranteusa.com.br";
export const SITE_URL = `https://${CANONICAL_HOST}`;

/**
 * Extracts the effective request hostname from proxy headers (`x-forwarded-host` or `host`)
 * falling back to `url.hostname`.
 */
export function resolveEffectiveHost(url: URL, headerHost?: string | null): string {
  const raw = headerHost?.split(",")[0]?.trim();
  if (raw) {
    return raw.replace(/:\d+$/, "").toLowerCase();
  }
  return url.hostname.toLowerCase();
}

/**
 * Returns the canonical HTTPS apex URL when a request hits the www hostname
 * (excluding /.well-known/ ACME challenges), or null if no redirect is needed.
 */
export function getCanonicalRedirectUrl(url: URL, headerHost?: string | null): string | null {
  const effectiveHost = resolveEffectiveHost(url, headerHost);
  if (effectiveHost !== WWW_HOST) {
    return null;
  }
  if (url.pathname.startsWith("/.well-known/")) {
    return null;
  }
  const target = new URL(url.toString());
  target.protocol = "https:";
  target.hostname = CANONICAL_HOST;
  target.port = "";
  return target.toString();
}
