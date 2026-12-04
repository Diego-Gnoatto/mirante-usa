import { defineMiddleware } from "astro:middleware";
import { getCanonicalRedirectUrl } from "./lib/canonical-host";

const PREVIEW_PIN = "mirantepreview2026";
const PREVIEW_COOKIE = "mirante_preview_pin";
const UNLOCK_PATH = "/__preview-unlock";

function hasValidPreviewCookie(cookieHeader: string | null): boolean {
  if (!cookieHeader) return false;
  return cookieHeader
    .split(";")
    .map((part) => part.trim())
    .some((part) => part === `${PREVIEW_COOKIE}=${PREVIEW_PIN}`);
}

function renderPreviewGateHtml(hasError: boolean): string {
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>MiranteUSA — Acesso Restrito</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 24px;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: #0b1f3a;
      color: #f8fafc;
    }
    .card {
      width: 100%;
      max-width: 400px;
      background: #ffffff;
      color: #0f172a;
      border-radius: 16px;
      padding: 32px 28px;
      box-shadow: 0 24px 48px rgba(0, 0, 0, 0.35);
    }
    .badge {
      display: inline-block;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #0b1f3a;
      background: #e2e8f0;
      padding: 4px 10px;
      border-radius: 999px;
      margin-bottom: 14px;
    }
    h1 { margin: 0 0 8px; font-size: 22px; line-height: 1.25; }
    p { margin: 0 0 20px; font-size: 14px; line-height: 1.5; color: #475569; }
    label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; }
    input {
      width: 100%;
      padding: 11px 12px;
      font-size: 15px;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      margin-bottom: 14px;
    }
    button {
      width: 100%;
      padding: 11px 16px;
      font-size: 15px;
      font-weight: 600;
      border: 0;
      border-radius: 10px;
      background: #0b1f3a;
      color: #ffffff;
      cursor: pointer;
    }
    button:hover { background: #163259; }
    .err {
      margin: 0 0 14px;
      padding: 9px 12px;
      border-radius: 8px;
      background: #fef2f2;
      color: #b91c1c;
      font-size: 13px;
      font-weight: 500;
    }
  </style>
</head>
<body>
  <main class="card">
    <span class="badge">MiranteUSA • Pré-lançamento</span>
    <h1>Ambiente protegido</h1>
    <p>Estamos finalizando os últimos ajustes. Digite o PIN de acesso para visualizar o site.</p>
    ${hasError ? '<p class="err">PIN incorreto. Tente novamente.</p>' : ""}
    <form method="post" action="${UNLOCK_PATH}">
      <label for="pin">PIN de acesso</label>
      <input id="pin" name="pin" type="password" autocomplete="current-password" required autofocus />
      <button type="submit">Entrar</button>
    </form>
  </main>
</body>
</html>`;
}

export const onRequest = defineMiddleware(async (context, next) => {
  const redirectTo = getCanonicalRedirectUrl(context.url);
  if (redirectTo) {
    return new Response(null, {
      status: 308,
      headers: {
        Location: redirectTo,
        "X-Robots-Tag": "noindex, nofollow, noarchive",
      },
    });
  }

  const { pathname } = context.url;
  if (pathname.startsWith("/.well-known/") || pathname === "/robots.txt") {
    const res = await next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    return res;
  }

  if (pathname === UNLOCK_PATH && context.request.method === "POST") {
    const form = await context.request.formData();
    const pin = String(form.get("pin") ?? "").trim();
    if (pin === PREVIEW_PIN) {
      return new Response(null, {
        status: 303,
        headers: {
          Location: "/",
          "Set-Cookie": `${PREVIEW_COOKIE}=${PREVIEW_PIN}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`,
          "X-Robots-Tag": "noindex, nofollow, noarchive",
        },
      });
    }
    return new Response(null, {
      status: 303,
      headers: {
        Location: "/?pin_error=1",
        "X-Robots-Tag": "noindex, nofollow, noarchive",
      },
    });
  }

  if (!hasValidPreviewCookie(context.request.headers.get("cookie"))) {
    const hasError = context.url.searchParams.get("pin_error") === "1";
    return new Response(renderPreviewGateHtml(hasError), {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow, noarchive",
      },
    });
  }

  const response = await next();
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return response;
});
