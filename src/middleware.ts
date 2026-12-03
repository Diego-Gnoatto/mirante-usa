import { defineMiddleware } from "astro:middleware";
import { getCanonicalRedirectUrl } from "./lib/canonical-host";

export const onRequest = defineMiddleware((context, next) => {
  const redirectTo = getCanonicalRedirectUrl(context.url);
  if (redirectTo) {
    return new Response(null, {
      status: 308,
      headers: { Location: redirectTo },
    });
  }
  return next();
});
