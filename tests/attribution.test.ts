import { describe, expect, test } from "bun:test";
import {
  buildParentWhatsappShareText,
  buildTrackedUniversityRedirectUrl,
  createClickToken,
} from "../src/lib/attribution";
import { handleOutboundRedirect, type OutboundClickLogInput } from "../src/pages/r/[slug]";
import { handleTrackPost } from "../src/pages/api/track";
import { handleLeadPost, type StudentLeadInsertInput } from "../src/pages/api/lead";

describe("First-party attribution, /r/[slug] official-website redirect, and /api/track", () => {
  test("buildTrackedUniversityRedirectUrl appends miranteusa referral UTMs and rejects unsafe protocols", () => {
    const token = createClickToken("university-of-akron-main-campus", 200800);
    const url = buildTrackedUniversityRedirectUrl("https://www.uakron.edu", token);
    expect(url).not.toBeNull();
    const parsed = new URL(url!);
    expect(parsed.hostname).toBe("www.uakron.edu");
    expect(parsed.searchParams.get("utm_source")).toBe("miranteusa");
    expect(parsed.searchParams.get("utm_medium")).toBe("referral");
    expect(parsed.searchParams.get("mirante_ref")).toBe(token);

    expect(buildTrackedUniversityRedirectUrl("javascript:alert(1)", token)).toBeNull();
    expect(buildTrackedUniversityRedirectUrl("", token)).toBeNull();
  });

  test("GET /r/[slug] redirects strictly to DB official website_url and logs first-touch UTM cookies", async () => {
    const logged: OutboundClickLogInput[] = [];
    const req = new Request(
      "https://miranteusa.com.br/r/university-of-akron-main-campus?from=profile&url=https://evil.example.com",
      {
        headers: {
          "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
          cookie:
            "mirante_vid=vid_123; mirante_ft_src=youtube; mirante_ft_med=video; mirante_ft_cmp=akron_launch",
        },
      }
    );

    const res = await handleOutboundRedirect("university-of-akron-main-campus", req, {
      findInstitutionBySlug: async (slug) =>
        slug === "university-of-akron-main-campus"
          ? { unitid: 200800, slug, website_url: "https://www.uakron.edu" }
          : null,
      logOutboundClick: async (entry) => {
        logged.push(entry);
      },
    });

    expect(res.status).toBe(302);
    const location = res.headers.get("Location")!;
    // Must NEVER use query param ?url=https://evil.example.com (open-redirect proof)
    expect(location.startsWith("https://www.uakron.edu/")).toBe(true);
    expect(location.includes("evil.example.com")).toBe(false);
    expect(logged).toHaveLength(1);
    expect(logged[0]?.first_touch_utm_source).toBe("youtube");
    expect(logged[0]?.visitor_id).toBe("vid_123");
  });

  test("GET /r/[slug] returns 404 on unknown or malformed slug", async () => {
    const res = await handleOutboundRedirect("../etc/passwd", new Request("https://miranteusa.com.br/r/x"), {
      findInstitutionBySlug: async () => null,
    });
    expect(res.status).toBe(404);
  });

  test("POST /api/track accepts allowlisted high-intent events, rejects unknown events, and skips DNT/bots", async () => {
    const recorded: unknown[] = [];
    const validRes = await handleTrackPost(
      new Request("https://miranteusa.com.br/api/track", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "user-agent": "Mozilla/5.0",
          cookie: "mirante_vid=vid_abc; mirante_ft_src=tiktok",
        },
        body: JSON.stringify({
          event_name: "university_view",
          unitid: 200800,
          slug: "university-of-akron-main-campus",
        }),
      }),
      {
        recordEvent: async (ev) => {
          recorded.push(ev);
        },
      }
    );
    expect(validRes.status).toBe(202);
    expect(recorded).toHaveLength(1);

    const invalidRes = await handleTrackPost(
      new Request("https://miranteusa.com.br/api/track", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ event_name: "arbitrary_unapproved_event" }),
      }),
      { recordEvent: async () => {} }
    );
    expect(invalidRes.status).toBe(400);

    const dntRes = await handleTrackPost(
      new Request("https://miranteusa.com.br/api/track", {
        method: "POST",
        headers: { "content-type": "application/json", dnt: "1" },
        body: JSON.stringify({ event_name: "university_view" }),
      }),
      {
        recordEvent: async () => {
          throw new Error("Should not record when DNT=1");
        },
      }
    );
    expect(dntRes.status).toBe(202);
  });

  test("POST /api/lead recovers first-touch UTM cookies when navigating across pages before calculator", async () => {
    let savedLead: StudentLeadInsertInput | null = null;
    const res = await handleLeadPost(
      new Request("https://miranteusa.com.br/api/lead", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: "mirante_ft_src=youtube; mirante_ft_med=organic_video; mirante_ft_cmp=nate_q1",
        },
        body: JSON.stringify({
          full_name: "Lucas Ferreira",
          whatsapp: "(11) 98888-7777",
          email: "lucas@exemplo.com.br",
          target_degree: "undergrad",
          gpa_brazil: 8.6,
          english_level: "intermediate",
          annual_budget_brl: 160000,
          utm_params: {},
          preferred_unitid: 200800,
        }),
      }),
      {
        insertLead: async (input) => {
          savedLead = input;
          return {
            id: "11111111-2222-4333-8444-555555555555",
            created_at: new Date().toISOString(),
          };
        },
      }
    );

    expect(res.status).toBe(201);
    expect(res.headers.get("Set-Cookie")).toContain("mirante_lid=11111111-2222-4333-8444-555555555555");
    expect(savedLead).not.toBeNull();
    expect(savedLead!.utm_params.utm_source).toBe("youtube");
    expect(savedLead!.utm_params.utm_campaign).toBe("nate_q1");
  });

  test("buildParentWhatsappShareText builds clean pt-BR summary with USD + BRL estimates", () => {
    const msg = buildParentWhatsappShareText({
      studentName: "Mariana Costa",
      gpaUs: 3.45,
      fxRate: 5.8,
      matches: [
        {
          inst_name: "University of Akron Main Campus",
          state_abbr: "OH",
          tier: "Safety",
          est_net_usd: 26500,
        },
      ],
    });
    expect(msg).toContain("Mariana");
    expect(msg).toContain("University of Akron Main Campus (OH)");
    expect(msg).toContain("utm_medium=parent_share");
  });
});
