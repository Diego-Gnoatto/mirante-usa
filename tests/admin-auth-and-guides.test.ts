import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  ADMIN_COOKIE_NAME,
  buildAdminLogoutCookie,
  buildAdminSessionCookie,
  createAdminToken,
  isAdminRequest,
  verifyAdminToken,
  verifyPasswordTimingSafe,
} from "../src/lib/admin-auth";
import { handleAdminLogin } from "../src/pages/api/admin/login";
import { handleAdminLogout } from "../src/pages/api/admin/logout";
import { handleGuideUpdate } from "../src/pages/api/admin/guides/[unitid]";
import { handleAdminLeadsGet } from "../src/pages/api/admin/leads";
import {
  escapeCsvCell,
  handleAdminLeadsCsvGet,
  serializeLeadsToCsv,
} from "../src/pages/api/admin/leads.csv";
import type { StudentLeadRow } from "../src/lib/db";

describe("admin auth fail-closed checks and guide sync (Review Focus #4)", () => {
  test("fails closed when secret is unset or token is tampered", () => {
    const token = createAdminToken("super-secret-key");
    expect(verifyAdminToken(token, "super-secret-key")).toBe(true);
    expect(verifyAdminToken(`${token}x`, "super-secret-key")).toBe(false);
    expect(verifyAdminToken(token, "")).toBe(false);
    expect(verifyAdminToken(null, "super-secret-key")).toBe(false);
    expect(verifyAdminToken("", "super-secret-key")).toBe(false);
    expect(verifyAdminToken("not.a.valid.token", "super-secret-key")).toBe(false);
    expect(verifyPasswordTimingSafe("pass123", "pass123")).toBe(true);
    expect(verifyPasswordTimingSafe("wrong", "pass123")).toBe(false);
    expect(verifyPasswordTimingSafe("pass123", "")).toBe(false);
    expect(verifyPasswordTimingSafe("", "")).toBe(false);
    expect(() => createAdminToken("")).toThrow();
  });

  test("rejects expired tokens and fails closed in isAdminRequest when ADMIN_PASSWORD is unset", () => {
    const pastNow = Date.now() - 30_000 * 1000;
    const expiredToken = createAdminToken("super-secret-key", pastNow);
    expect(verifyAdminToken(expiredToken, "super-secret-key", Date.now())).toBe(false);

    const prevPw = process.env.ADMIN_PASSWORD;
    const prevSecret = process.env.ADMIN_SESSION_SECRET;
    try {
      delete process.env.ADMIN_PASSWORD;
      process.env.ADMIN_SESSION_SECRET = "super-secret-key";
      const validToken = createAdminToken("super-secret-key");
      const req = new Request("http://localhost/admin", {
        headers: { cookie: `${ADMIN_COOKIE_NAME}=${validToken}` },
      });
      expect(isAdminRequest(req)).toBe(false);

      process.env.ADMIN_PASSWORD = "admin-pw";
      expect(isAdminRequest(req)).toBe(true);

      delete process.env.ADMIN_SESSION_SECRET;
      const fallbackToken = createAdminToken("admin-pw");
      const reqWithPwSecret = new Request("http://localhost/admin", {
        headers: { cookie: `${ADMIN_COOKIE_NAME}=${fallbackToken}` },
      });
      expect(isAdminRequest(reqWithPwSecret)).toBe(true);
    } finally {
      if (prevPw === undefined) delete process.env.ADMIN_PASSWORD;
      else process.env.ADMIN_PASSWORD = prevPw;
      if (prevSecret === undefined) delete process.env.ADMIN_SESSION_SECRET;
      else process.env.ADMIN_SESSION_SECRET = prevSecret;
    }
  });

  test("POST /api/admin/login fails closed with 503 when ADMIN_PASSWORD unset and sets HttpOnly cookie on valid login", async () => {
    const unconfiguredReq = new Request("http://localhost/api/admin/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: "anything" }),
    });
    const unconfiguredRes = await handleAdminLogin(unconfiguredReq, {
      getPassword: () => "",
      getSecret: () => "",
    });
    expect(unconfiguredRes.status).toBe(503);

    const wrongReq = new Request("http://localhost/api/admin/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: "wrong" }),
    });
    const wrongRes = await handleAdminLogin(wrongReq, {
      getPassword: () => "correct-horse",
      getSecret: () => "hmac-secret",
    });
    expect(wrongRes.status).toBe(401);

    const okReq = new Request("https://niche.example.com/api/admin/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: "correct-horse" }),
    });
    const okRes = await handleAdminLogin(okReq, {
      getPassword: () => "correct-horse",
      getSecret: () => "hmac-secret",
    });
    expect(okRes.status).toBe(200);
    const setCookie = okRes.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${ADMIN_COOKIE_NAME}=`);
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");
    expect(setCookie).toContain("Path=/");
    expect(setCookie).toContain("Max-Age=28800");
    expect(setCookie).toContain("Secure");

    const httpCookie = buildAdminSessionCookie("tok", "http://localhost/admin");
    expect(httpCookie).not.toContain("Secure");

    const proxiedLoginReq = new Request("http://internal-app:4321/api/admin/login", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-proto": "https",
      },
      body: JSON.stringify({ password: "correct-horse" }),
    });
    const proxiedLoginRes = await handleAdminLogin(proxiedLoginReq, {
      getPassword: () => "correct-horse",
      getSecret: () => "hmac-secret",
    });
    expect(proxiedLoginRes.status).toBe(200);
    expect(proxiedLoginRes.headers.get("set-cookie")).toContain("; Secure");

    const multiProxyCookie = buildAdminSessionCookie(
      "tok",
      new Request("http://internal-app:4321/admin", {
        headers: { "x-forwarded-proto": "HTTPS, http" },
      })
    );
    expect(multiProxyCookie).toContain("; Secure");

    const httpProxyCookie = buildAdminSessionCookie(
      "tok",
      new Request("http://localhost/admin", {
        headers: { "x-forwarded-proto": "http" },
      })
    );
    expect(httpProxyCookie).not.toContain("Secure");
  });

  test("POST /api/admin/logout clears session cookie", async () => {
    const res = await handleAdminLogout(
      new Request("http://localhost/api/admin/logout", { method: "POST" })
    );
    expect(res.status).toBe(200);
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${ADMIN_COOKIE_NAME}=`);
    expect(setCookie).toContain("Max-Age=0");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).not.toContain("Secure");

    const proxiedLogoutRes = await handleAdminLogout(
      new Request("http://internal-app:4321/api/admin/logout", {
        method: "POST",
        headers: { "x-forwarded-proto": "https" },
      })
    );
    expect(proxiedLogoutRes.headers.get("set-cookie")).toContain("; Secure");
    expect(buildAdminLogoutCookie("http://localhost/admin")).not.toContain("Secure");
  });

  test("PUT /api/admin/guides/[unitid] rejects unauthenticated requests with 401", async () => {
    const req = new Request("http://localhost/api/admin/guides/134130", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ duolingo_accepted: true }),
    });
    const res = await handleGuideUpdate(req, "134130", {
      isAuthed: () => false,
      upsertGuide: async () => {},
      syncSearch: async () => {},
    });
    expect(res.status).toBe(401);
  });

  test("PUT /api/admin/guides/[unitid] updates guide and triggers Meilisearch single-doc sync", async () => {
    let syncedUnitid: number | null = null;
    const req = new Request("http://localhost/api/admin/guides/134130", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        duolingo_accepted: true,
        duolingo_min_score: 115,
        accepts_enem: false,
      }),
    });
    const res = await handleGuideUpdate(req, "134130", {
      isAuthed: () => true,
      upsertGuide: async () => {},
      syncSearch: async (id) => {
        syncedUnitid = id;
      },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.guideUpdated).toBe(true);
    expect(body.searchSynced).toBe(true);
    expect<number | null>(syncedUnitid).toBe(134130);
  });

  test("PUT /api/admin/guides/[unitid] returns 200 with searchSynced=false when Meilisearch is offline", async () => {
    const req = new Request("http://localhost/api/admin/guides/134130", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ min_toefl_ibt: 80 }),
    });
    const res = await handleGuideUpdate(req, "134130", {
      isAuthed: () => true,
      upsertGuide: async () => {},
      syncSearch: async () => {
        throw new Error("Meilisearch connection refused");
      },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.guideUpdated).toBe(true);
    expect(body.searchSynced).toBe(false);
  });

  test("PUT /api/admin/guides/[unitid] rejects invalid unitid or invalid fields with 400", async () => {
    const badUnitidReq = new Request("http://localhost/api/admin/guides/not-a-number", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ duolingo_accepted: true }),
    });
    const badUnitidRes = await handleGuideUpdate(badUnitidReq, "not-a-number", {
      isAuthed: () => true,
      upsertGuide: async () => {},
      syncSearch: async () => {},
    });
    expect(badUnitidRes.status).toBe(400);

    const badPayloadReq = new Request("http://localhost/api/admin/guides/134130", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ recommended_gpa_us: 9.5 }),
    });
    const badPayloadRes = await handleGuideUpdate(badPayloadReq, "134130", {
      isAuthed: () => true,
      upsertGuide: async () => {},
      syncSearch: async () => {},
    });
    expect(badPayloadRes.status).toBe(400);
  });
});

describe("admin leads JSON and CSV formula-injection export", () => {
  const sampleLeads: StudentLeadRow[] = [
    {
      id: "lead-1",
      full_name: '=CMD("calc")',
      whatsapp: "+55 11 99999-8888",
      email: "ana@example.com",
      gpa_brazil: 8.5,
      gpa_us_converted: 3.4,
      english_level: "intermediate",
      annual_budget_brl: 180000,
      target_degree: "undergrad",
      matched_unitids: [134130, 135717],
      utm_params: { utm_source: "google", note: 'hello, "world"' },
      espocrm_lead_id: null,
      created_at: new Date("2026-11-27T12:00:00Z"),
    },
  ];

  test("GET /api/admin/leads rejects unauthenticated with 401 and returns leads when authed", async () => {
    const unauthed = await handleAdminLeadsGet(
      new Request("http://localhost/api/admin/leads"),
      { isAuthed: () => false, listLeads: async () => sampleLeads }
    );
    expect(unauthed.status).toBe(401);

    const authed = await handleAdminLeadsGet(
      new Request("http://localhost/api/admin/leads"),
      { isAuthed: () => true, listLeads: async () => sampleLeads }
    );
    expect(authed.status).toBe(200);
    const body = await authed.json();
    expect(body.leads).toHaveLength(1);
    expect(body.leads[0].id).toBe("lead-1");
  });

  test("escapeCsvCell neutralizes spreadsheet formula prefixes and escapes RFC-4180 quotes", () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell("+55 11 99999-8888")).toBe("'+55 11 99999-8888");
    expect(escapeCsvCell("-1+1")).toBe("'-1+1");
    expect(escapeCsvCell("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)");
    expect(escapeCsvCell("\tmalicious")).toBe("'\tmalicious");
    expect(escapeCsvCell("\rmalicious")).toBe('"\'\rmalicious"');
    expect(escapeCsvCell('Ana, "Bia"')).toBe('"Ana, ""Bia"""');
  });

  test("GET /api/admin/leads.csv requires auth and returns safe RFC-4180 CSV", async () => {
    const unauthed = await handleAdminLeadsCsvGet(
      new Request("http://localhost/api/admin/leads.csv"),
      { isAuthed: () => false, listLeads: async () => sampleLeads }
    );
    expect(unauthed.status).toBe(401);

    const authed = await handleAdminLeadsCsvGet(
      new Request("http://localhost/api/admin/leads.csv"),
      { isAuthed: () => true, listLeads: async () => sampleLeads }
    );
    expect(authed.status).toBe(200);
    expect(authed.headers.get("content-type")).toContain("text/csv");
    expect(authed.headers.get("content-disposition")).toContain("miranteusa-leads.csv");

    const csv = await authed.text();
    expect(csv).toContain('"\'=CMD(""calc"")"');
    expect(csv).toContain("'+55 11 99999-8888");
    const serialized = serializeLeadsToCsv(sampleLeads);
    expect(serialized.split("\r\n").length).toBe(2);
  });

  test("admin UI and APIs obey XSS-safe DOM rendering and Phase 1 isolation constraints", () => {
    const adminPage = readFileSync("src/pages/admin/index.astro", "utf-8");
    expect(adminPage).not.toContain("innerHTML");
    expect(adminPage).not.toContain("partner_affiliate_url");
    expect(adminPage.toLowerCase()).not.toContain("espocrm.");
    expect(adminPage).toContain('Astro.response.headers.set("Cache-Control", "private, no-store")');
    expect(adminPage).toMatch(/id="f-gpa-us"[^>]*step="0\.01"/);
  });
});
