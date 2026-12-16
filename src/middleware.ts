import { defineMiddleware } from "astro:middleware";
import { getCanonicalRedirectUrl, resolveEffectiveHost } from "./lib/canonical-host";

const PRIVATE_PATH_PREFIXES = ["/admin", "/api"];

function isPrivateRoute(pathname: string): boolean {
  return PRIVATE_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function isPreviewHostname(hostname: string): boolean {
  return hostname.endsWith(".vercel.app");
}

export const onRequest = defineMiddleware(async (context, next) => {
  const headerHost =
    context.request.headers.get("x-forwarded-host") ?? context.request.headers.get("host");
  const redirectTo = getCanonicalRedirectUrl(context.url, headerHost);
  if (redirectTo) {
    return new Response(null, {
      status: 308,
      headers: {
        Location: redirectTo,
      },
    });
  }

  const response = await next();
  const { pathname } = context.url;
  const effectiveHost = resolveEffectiveHost(context.url, headerHost);
  const isPreviewEnv =
    (process.env.VERCEL_ENV ?? import.meta.env.VERCEL_ENV) === "preview";

  if (isPrivateRoute(pathname) || isPreviewHostname(effectiveHost) || isPreviewEnv) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  if (!response.headers.has("X-Content-Type-Options")) {
    response.headers.set("X-Content-Type-Options", "nosniff");
  }
  if (!response.headers.has("Referrer-Policy")) {
    response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  }
  if (!response.headers.has("X-Frame-Options")) {
    response.headers.set("X-Frame-Options", "SAMEORIGIN");
  }

  return response;
});
