import type { APIRoute } from "astro";
import { adminJsonResponse, buildAdminLogoutCookie } from "../../../lib/admin-auth";

export async function handleAdminLogout(request: Request): Promise<Response> {
  return adminJsonResponse(
    { ok: true },
    200,
    {
      "Set-Cookie": buildAdminLogoutCookie(request.url),
    }
  );
}

export const POST: APIRoute = async ({ request }) => {
  return handleAdminLogout(request);
};
