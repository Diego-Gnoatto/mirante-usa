import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import miranteTenant from "../tenants/mirante-usa.json";
import { createWorkerApp } from "../src/index";
import type { Env, TenantConfig } from "../src/types";

const noopCtx: ExecutionContext = {
  waitUntil(p) {
    p.catch(() => {});
  },
  passThroughOnException() {},
};

describe("White-Label Edge Chatbot Worker", () => {
  const app = createWorkerApp({ widgetJs: "/* test widget */" });
  const baseEnv: Env = {
    ENVIRONMENT: "test",
    PUBLIC_MIRANTE_CATALOG_URL: "http://127.0.0.1:59999/unavailable",
  };

  test("tenants/mirante-usa.json conforms to tenant.schema.json required keys & patterns", () => {
    const schema = JSON.parse(
      readFileSync(resolve(import.meta.dir, "../schemas/tenant.schema.json"), "utf8")
    ) as {
      required: string[];
    };
    const cfg = miranteTenant as TenantConfig;
    for (const key of schema.required) {
      expect((cfg as unknown as Record<string, unknown>)[key]).toBeDefined();
    }
    expect(cfg.tenant_id).toMatch(/^[a-z0-9-]+$/);
    expect(cfg.ui.primary_color).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(cfg.quotas.max_messages_per_session).toBeGreaterThanOrEqual(5);
  });

  test("CORS blocks unauthorized Origins with 403 and allows miranteusa.com.br", async () => {
    const blocked = await app.fetch!(
      new Request("https://bot.miranteusa.com.br/api/chat", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://evil-phishing.example.com",
        },
        body: JSON.stringify({ tenant_id: "mirante-usa", message: "oi" }),
      }),
      baseEnv,
      noopCtx
    );
    expect(blocked.status).toBe(403);

    const allowed = await app.fetch!(
      new Request("https://bot.miranteusa.com.br/api/chat", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://miranteusa.com.br",
        },
        body: JSON.stringify({
          tenant_id: "mirante-usa",
          session_id: "test-cors-ok",
          message: "Oi",
        }),
      }),
      baseEnv,
      noopCtx
    );
    expect(allowed.status).toBe(200);
    expect(allowed.headers.get("Access-Control-Allow-Origin")).toBe(
      "https://miranteusa.com.br"
    );
  });

  test("Tier 0 quick card payload returns instant deterministic answer with zero LLM calls", async () => {
    const res = await app.fetch!(
      new Request("http://localhost:8787/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          tenant_id: "mirante-usa",
          session_id: "test-tier0",
          payload: "INTENT_SCHOLARSHIPS",
        }),
      }),
      baseEnv,
      noopCtx
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { tier: string; reply: string; quick_cards: unknown[] };
    expect(body.tier).toBe("tier0_deterministic");
    expect(body.reply).toContain("University of Akron");
    expect(body.quick_cards.length).toBeGreaterThan(0);
  });

  test("Tier 1 handles simple greetings on edge and Tier 2 captures contact lead cleanly", async () => {
    const tier1 = await app.fetch!(
      new Request("http://localhost:8787/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          tenant_id: "mirante-usa",
          session_id: "test-tier1-2",
          message: "Olá!",
        }),
      }),
      baseEnv,
      noopCtx
    );
    const b1 = (await tier1.json()) as { tier: string };
    expect(b1.tier).toBe("tier1_workers_ai");

    const tier2 = await app.fetch!(
      new Request("http://localhost:8787/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          tenant_id: "mirante-usa",
          session_id: "test-tier1-2",
          message: "Quero bolsas na University of Akron, meu WhatsApp é (11) 98888-7777",
        }),
      }),
      baseEnv,
      noopCtx
    );
    const b2 = (await tier2.json()) as {
      tier: string;
      lead_captured?: boolean;
    };
    expect(b2.tier).toBe("tier2_fallback");
    expect(b2.lead_captured).toBe(true);

    const histRes = await app.fetch!(
      new Request(
        "http://localhost:8787/api/history?tenant=mirante-usa&session_id=test-tier1-2"
      ),
      baseEnv,
      noopCtx
    );
    expect(histRes.status).toBe(200);
    const histBody = (await histRes.json()) as {
      turns: unknown[];
      lead_captured: boolean;
    };
    expect(histBody.turns.length).toBeGreaterThanOrEqual(4);
    expect(histBody.lead_captured).toBe(true);
  });

  test("Rate limiter enforces requests_per_minute_per_ip (429)", async () => {
    let lastStatus = 200;
    for (let i = 0; i < 17; i++) {
      const r = await app.fetch!(
        new Request("http://localhost:8787/api/chat", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-forwarded-for": "203.0.113.99",
          },
          body: JSON.stringify({
            tenant_id: "mirante-usa",
            session_id: "test-rl",
            payload: "INTENT_COSTS",
          }),
        }),
        baseEnv,
        noopCtx
      );
      lastStatus = r.status;
    }
    expect(lastStatus).toBe(429);
  });
});
