import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE_NAME = "mirante_admin_session";
export const ADMIN_SESSION_MAX_AGE_SECONDS = 28800; // 8 hours

interface AdminTokenPayload {
  iat: number;
  exp: number;
  nonce: string;
}

function sha256Digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

function isHttpsUrl(requestUrl: string): boolean {
  try {
    return new URL(requestUrl).protocol === "https:";
  } catch {
    return false;
  }
}

function isForwardedHttps(headers: Headers | null | undefined): boolean {
  const proto = headers?.get("x-forwarded-proto");
  if (!proto) {
    return false;
  }
  return proto.split(",")[0]?.trim().toLowerCase() === "https";
}

export function isSecureAdminRequest(
  requestOrUrl: Request | string,
  headers?: Headers
): boolean {
  if (typeof requestOrUrl === "string") {
    return isHttpsUrl(requestOrUrl) || isForwardedHttps(headers);
  }
  return isHttpsUrl(requestOrUrl.url) || isForwardedHttps(requestOrUrl.headers);
}

/**
 * Returns the configured admin password from `ADMIN_PASSWORD`, or `""` when unset/blank.
 * Fail-closed: never provides a fallback default password.
 */
function readEnv(name: string): string | undefined {
  const fromProcess = process.env[name];
  if (typeof fromProcess === "string" && fromProcess.length > 0) {
    return fromProcess;
  }
  const viteEnv = (import.meta as { env?: Record<string, unknown> }).env;
  const fromImportMeta = viteEnv?.[name];
  return typeof fromImportMeta === "string" && fromImportMeta.length > 0
    ? fromImportMeta
    : undefined;
}

export function getAdminPassword(): string {
  const raw = readEnv("ADMIN_PASSWORD");
  if (!raw || raw.trim().length === 0) {
    return "";
  }
  return raw;
}

/**
 * Returns the HMAC signing secret (`ADMIN_SESSION_SECRET || ADMIN_PASSWORD`) only when
 * `ADMIN_PASSWORD` is configured. Returns `""` when unconfigured (fail-closed).
 */
export function getAdminSigningSecret(): string {
  const password = getAdminPassword();
  if (!password) {
    return "";
  }
  const sessionSecret = readEnv("ADMIN_SESSION_SECRET");
  if (sessionSecret && sessionSecret.trim().length > 0) {
    return sessionSecret;
  }
  return password;
}

/**
 * Constant-time password comparison using fixed-length SHA-256 digests so unequal
 * lengths do not leak password length and empty/unset passwords always fail closed.
 */
export function verifyPasswordTimingSafe(input: string, expected: string): boolean {
  if (typeof input !== "string" || typeof expected !== "string") {
    return false;
  }
  if (expected.trim().length === 0 || input.length === 0) {
    return false;
  }
  return timingSafeEqual(sha256Digest(input), sha256Digest(expected));
}

/**
 * Creates an HMAC-SHA256 signed session token valid for 8 hours.
 * Throws if the signing secret is empty.
 */
export function createAdminToken(secret: string, nowMs = Date.now()): string {
  if (typeof secret !== "string" || secret.trim().length === 0) {
    throw new Error("Admin session secret is required to sign tokens.");
  }

  const iat = Math.floor(nowMs / 1000);
  const payload: AdminTokenPayload = {
    iat,
    exp: iat + ADMIN_SESSION_MAX_AGE_SECONDS,
    nonce: randomBytes(16).toString("hex"),
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signatureB64 = createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");

  return `${payloadB64}.${signatureB64}`;
}

/**
 * Verifies an HMAC-SHA256 signed session token in constant time and checks expiration.
 * Fails closed when token or secret is missing, empty, malformed, tampered, or expired.
 */
export function verifyAdminToken(
  token: string | null | undefined,
  secret: string,
  nowMs = Date.now()
): boolean {
  if (
    typeof token !== "string" ||
    token.length === 0 ||
    typeof secret !== "string" ||
    secret.trim().length === 0
  ) {
    return false;
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return false;
  }
  const [payloadB64, signatureB64] = parts;
  if (!payloadB64 || !signatureB64) {
    return false;
  }

  const expectedSignatureB64 = createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");

  if (!timingSafeEqual(sha256Digest(signatureB64), sha256Digest(expectedSignatureB64))) {
    return false;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as Partial<AdminTokenPayload>;

    if (
      typeof parsed.exp !== "number" ||
      !Number.isFinite(parsed.exp) ||
      typeof parsed.iat !== "number" ||
      !Number.isFinite(parsed.iat)
    ) {
      return false;
    }

    const nowSec = Math.floor(nowMs / 1000);
    return nowSec < parsed.exp;
  } catch {
    return false;
  }
}

export function parseCookies(cookieHeader: string | null): Record<string, string> {
  if (!cookieHeader) {
    return {};
  }
  const cookies: Record<string, string> = {};
  for (const segment of cookieHeader.split(";")) {
    const eqIdx = segment.indexOf("=");
    if (eqIdx <= 0) continue;
    const name = segment.slice(0, eqIdx).trim();
    const rawVal = segment.slice(eqIdx + 1).trim();
    if (!name) continue;
    try {
      cookies[name] = decodeURIComponent(rawVal);
    } catch {
      cookies[name] = rawVal;
    }
  }
  return cookies;
}

export function getAdminCookieToken(req: Request): string | null {
  const cookies = parseCookies(req.headers.get("cookie"));
  return cookies[ADMIN_COOKIE_NAME] ?? null;
}

/**
 * Checks whether an incoming request carries a valid admin session cookie.
 * Always fails closed if `ADMIN_PASSWORD` is unset.
 */
export function isAdminRequest(req: Request): boolean {
  const secret = getAdminSigningSecret();
  if (!secret) {
    return false;
  }
  const token = getAdminCookieToken(req);
  return verifyAdminToken(token, secret);
}

export function buildAdminSessionCookie(
  token: string,
  requestOrUrl: Request | string,
  headers?: Headers
): string {
  const parts = [
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "HttpOnly",
    "SameSite=Lax",
    "Path=/",
    `Max-Age=${ADMIN_SESSION_MAX_AGE_SECONDS}`,
  ];
  if (isSecureAdminRequest(requestOrUrl, headers)) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function buildAdminLogoutCookie(
  requestOrUrl: Request | string,
  headers?: Headers
): string {
  const parts = [
    `${ADMIN_COOKIE_NAME}=`,
    "HttpOnly",
    "SameSite=Lax",
    "Path=/",
    "Max-Age=0",
  ];
  if (isSecureAdminRequest(requestOrUrl, headers)) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function adminJsonResponse(
  payload: Record<string, unknown>,
  status: number,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}
