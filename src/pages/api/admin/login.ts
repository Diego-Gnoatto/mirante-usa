import type { APIRoute } from "astro";
import { z } from "zod";
import {
  adminJsonResponse,
  buildAdminSessionCookie,
  createAdminToken,
  getAdminPassword,
  getAdminSigningSecret,
  verifyPasswordTimingSafe,
} from "../../../lib/admin-auth";

const loginSchema = z.object({
  password: z.string().min(1),
});

export interface AdminLoginDeps {
  getPassword?: () => string;
  getSecret?: () => string;
}

/**
 * Authenticates admin access using `ADMIN_PASSWORD` and issues an HMAC-signed HTTP-only cookie.
 * Fails closed with 503 if `ADMIN_PASSWORD` is unset.
 */
export async function handleAdminLogin(
  request: Request,
  deps?: AdminLoginDeps
): Promise<Response> {
  const expectedPassword = deps?.getPassword ? deps.getPassword() : getAdminPassword();
  const signingSecret = deps?.getSecret ? deps.getSecret() : getAdminSigningSecret();

  if (!expectedPassword || !signingSecret) {
    return adminJsonResponse(
      {
        ok: false,
        error: "ADMIN_PASSWORD não configurada no servidor. Acesso administrativo bloqueado.",
      },
      503
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return adminJsonResponse(
      { ok: false, error: "Corpo da requisição inválido. Envie JSON válido." },
      400
    );
  }

  const parsed = loginSchema.safeParse(rawBody);
  if (!parsed.success) {
    return adminJsonResponse(
      { ok: false, error: "Informe a senha de acesso." },
      400
    );
  }

  if (!verifyPasswordTimingSafe(parsed.data.password, expectedPassword)) {
    return adminJsonResponse(
      { ok: false, error: "Senha incorreta." },
      401
    );
  }

  const token = createAdminToken(signingSecret);
  return adminJsonResponse(
    { ok: true },
    200,
    {
      "Set-Cookie": buildAdminSessionCookie(token, request.url),
    }
  );
}

export const POST: APIRoute = async ({ request }) => {
  return handleAdminLogin(request);
};
