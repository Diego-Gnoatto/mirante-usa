export const CANONICAL_HOST = "miranteusa.com.br";
export const WWW_HOST = "www.miranteusa.com.br";

/**
 * Returns the canonical HTTPS apex URL when a request hits the www hostname
 * (excluding /.well-known/ ACME challenges), or null if no redirect is needed.
 */
export function getCanonicalRedirectUrl(url: URL): string | null {
  if (url.hostname.toLowerCase() !== WWW_HOST) {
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
