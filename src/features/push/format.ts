/** Pure helpers shared by the push page (server) and its modals (client). */

export type AudienceFilter = { lang?: string; country?: string; city?: string; ordered?: "yes" | "no" };

export function parseAudience(raw: string): AudienceFilter {
  try { const o = JSON.parse(raw) as AudienceFilter; return o && typeof o === "object" ? o : {}; } catch { return {}; }
}

/** Human chips for an audience filter; an empty list means "everyone". */
export function audienceChips(a: AudienceFilter, langName: (code: string) => string = (c) => c.toUpperCase()): string[] {
  const out: string[] = [];
  if (a.lang) out.push(`Language: ${langName(a.lang)}`);
  if (a.country) out.push(`Country: ${a.country}`);
  if (a.city) out.push(`City: ${a.city}`);
  if (a.ordered === "yes") out.push("Already ordered");
  if (a.ordered === "no") out.push("Never ordered");
  return out;
}

export function parseErrors(raw: string): Record<string, number> {
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(o)) if (typeof v === "number" && v > 0) out[k] = v;
    return out;
  } catch { return {}; }
}

/** What an HTTP status from a push service usually means (0 = the request never got an answer). */
export function explainStatus(code: string): string {
  const n = Number(code);
  if (n === 0) return "No answer from the push service (network error or timeout)";
  if (n === 400) return "Rejected as malformed";
  if (n === 401 || n === 403) return "Push service refused our credentials (VAPID)";
  if (n === 413) return "Notification too large";
  if (n === 429) return "Push service is rate limiting us";
  if (n >= 500) return "Push service had a temporary problem";
  return "Unexpected response from the push service";
}

export const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);

export const fmtDate = (ms: number) => new Date(ms).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function fmtDuration(ms: number): string {
  if (ms < 1000) return "under 1 s";
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m} min ${s % 60 ? `${s % 60} s` : ""}`.trim() : `${Math.floor(m / 60)} h ${m % 60} min`;
}

export type PushRow = {
  id: string; title: string; body: string; url: string; image: string; status: "sending" | "sent";
  targeted: number; delivered: number; failed: number; expired: number; clicks: number;
  errors: Record<string, number>; audience: string[]; by: string; at: number; completedAt: number | null;
};
