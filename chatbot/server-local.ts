import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createWorkerApp } from "./src/index";
import type { Env } from "./src/types";

function loadDotEnv(filePath: string): Record<string, string> {
  if (!existsSync(filePath)) return {};
  const out: Record<string, string> = {};
  for (const line of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return out;
}

const dotEnv = loadDotEnv(resolve(import.meta.dir, ".env"));
const env: Env = {
  ENVIRONMENT: "local-demo",
  DEFAULT_REASONING_MODEL:
    process.env.DEFAULT_REASONING_MODEL || dotEnv.DEFAULT_REASONING_MODEL || "gemini-flash-latest",
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || dotEnv.GEMINI_API_KEY,
  GROQ_API_KEY: process.env.GROQ_API_KEY || dotEnv.GROQ_API_KEY,
  GROQ_MODEL: process.env.GROQ_MODEL || dotEnv.GROQ_MODEL || "openai/gpt-oss-120b",
  SUPABASE_URL: process.env.SUPABASE_URL || dotEnv.SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY:
    process.env.SUPABASE_SERVICE_ROLE_KEY || dotEnv.SUPABASE_SERVICE_ROLE_KEY,
  PUBLIC_MIRANTE_CATALOG_URL:
    process.env.PUBLIC_MIRANTE_CATALOG_URL ||
    dotEnv.PUBLIC_MIRANTE_CATALOG_URL ||
    "https://miranteusa.com.br/api/catalog.json",
  MIRANTE_LEAD_ENDPOINT:
    process.env.MIRANTE_LEAD_ENDPOINT || dotEnv.MIRANTE_LEAD_ENDPOINT,
};

async function buildWidgetString(): Promise<string> {
  const buildOut = await Bun.build({
    entrypoints: [resolve(import.meta.dir, "src/widget/loader.ts")],
    minify: true,
    target: "browser",
  });
  if (!buildOut.success || !buildOut.outputs[0]) {
    throw new Error("Failed to bundle src/widget/loader.ts");
  }
  return await buildOut.outputs[0].text();
}

const transcriptPath = resolve(import.meta.dir, "demo-transcripts.jsonl");
const widgetJs = await buildWidgetString();
const worker = createWorkerApp({
  widgetJs,
  onTurnLog(entry) {
    try {
      appendFileSync(transcriptPath, `${JSON.stringify(entry)}\n`, "utf8");
    } catch {}
  },
});
const port = Number(process.env.PORT || dotEnv.PORT || 8787);

const localCtx: ExecutionContext = {
  waitUntil(promise: Promise<unknown>) {
    promise.catch((err) => console.warn("[local-ctx] waitUntil error:", err));
  },
  passThroughOnException() {},
};

const server = Bun.serve({
  port,
  fetch(req) {
    return worker.fetch!(req, env, localCtx);
  },
});

console.log(
  `[mirante-chatbot-edge] Demo running at http://localhost:${server.port}/demo (Gemini live: ${Boolean(
    env.GEMINI_API_KEY
  )})`
);
