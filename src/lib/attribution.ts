import { createHmac, randomBytes } from "node:crypto";
import { z } from "zod";

export const TRACKED_EVENT_NAMES = [
  "page_view",
  "university_view",
  "directory_filter",
  "calculator_start",
  "calculator_complete",
  "diagnostico_submit",
  "lead_submit",
  "chat_open",
  "outbound_university_click",
  "compare_universities",
  "whatsapp_parent_share",
  "ranking_view",
  "hero_featured_click",
] as const;

export type TrackedEventName = (typeof TRACKED_EVENT_NAMES)[number];

export const trackEventPayloadSchema = z.object({
  event_name: z.enum(TRACKED_EVENT_NAMES),
  visitor_id: z.string().trim().max(120).nullable().optional(),
  unitid: z.number().int().positive().nullable().optional(),
  slug: z.string().trim().max(180).nullable().optional(),
  page_path: z.string().trim().max(300).nullable().optional(),
  utm_source: z.string().trim().max(200).nullable().optional(),
  utm_medium: z.string().trim().max(200).nullable().optional(),
  utm_campaign: z.string().trim().max(200).nullable().optional(),
  utm_content: z.string().trim().max(200).nullable().optional(),
  properties: z
    .record(z.union([z.string().max(300), z.number(), z.boolean(), z.null()]))
    .optional()
    .default({}),
});

export type TrackEventPayload = z.infer<typeof trackEventPayloadSchema>;

const BOT_UA_PATTERN =
  /bot|crawl|spider|slurp|headlesschrome|lighthouse|pagespeed|pingdom|uptimerobot|facebookexternalhit|whatsapp\/[0-9]|preview/i;

export function isBotOrDntRequest(request: Request): boolean {
  const dnt = request.headers.get("dnt") || request.headers.get("sec-gpc");
  if (dnt === "1") return true;
  const ua = request.headers.get("user-agent") ?? "";
  if (!ua.trim()) return false;
  return BOT_UA_PATTERN.test(ua);
}

export function parseCookies(cookieHeader: string | null): Record<string, string> {
  if (!cookieHeader) return {};
  const out: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(rawVal);
    } catch {
      out[key] = rawVal;
    }
  }
  return out;
}

export function createClickToken(slug: string, unitid: number | null): string {
  const nonce = randomBytes(6).toString("hex");
  const ts = Date.now().toString(36);
  const secret =
    process.env.ATTRIBUTION_HMAC_SECRET ||
    process.env.ADMIN_PASSWORD ||
    "miranteusa-click-attribution";
  const sig = createHmac("sha256", secret)
    .update(`${slug}:${unitid ?? 0}:${ts}:${nonce}`)
    .digest("hex")
    .slice(0, 12);
  return `mc_${ts}_${nonce}_${sig}`;
}

/**
 * Validates a database-sourced `website_url` (never user-supplied URL!) and appends
 * clean MiranteUSA referral UTM parameters so partner universities see MiranteUSA
 * in their own analytics without using any commercial affiliate link.
 */
export function buildTrackedUniversityRedirectUrl(
  dbWebsiteUrl: string | null | undefined,
  clickToken: string
): string | null {
  if (!dbWebsiteUrl || typeof dbWebsiteUrl !== "string") return null;
  const trimmed = dbWebsiteUrl.trim();
  if (!trimmed) return null;
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }

  if (!parsed.hostname || !parsed.hostname.includes(".")) {
    return null;
  }

  parsed.searchParams.set("utm_source", "miranteusa");
  parsed.searchParams.set("utm_medium", "referral");
  parsed.searchParams.set("utm_campaign", "university_profile");
  parsed.searchParams.set("mirante_ref", clickToken);
  return parsed.toString();
}

export { buildParentWhatsappShareText, type ParentShareMatchItem } from "./whatsapp-share";
