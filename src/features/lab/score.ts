/** Product scorecard. Every criterion is 1–5 where 5 is always the good end. Pure. */
export const CRITERIA = [
  { id: "demand", label: "Demand evidence", hint: "5 = many long-running ads or proven sales", weight: 25 },
  { id: "margin", label: "Margin", hint: "5 = comfortable margin after delivery and returns", weight: 25 },
  { id: "competition", label: "Competition", hint: "5 = few sellers, room to enter", weight: 15 },
  { id: "wow", label: "Wow factor", hint: "5 = stops the scroll, easy to show on video", weight: 15 },
  { id: "logistics", label: "Logistics", hint: "5 = light, sturdy, easy to deliver", weight: 10 },
  { id: "compliance", label: "Compliance", hint: "5 = no safety, licensing or claim risk", weight: 10 },
] as const;
export type CriterionId = (typeof CRITERIA)[number]["id"];
export const CRITERION_IDS = CRITERIA.map((c) => c.id) as [CriterionId, ...CriterionId[]];
export type Scorecard = Partial<Record<CriterionId, { score: number; reason: string }>>;

export function parseScorecard(raw: unknown): Scorecard {
  let o: unknown = raw;
  if (typeof raw === "string") { try { o = JSON.parse(raw); } catch { return {}; } }
  if (!o || typeof o !== "object") return {};
  const out: Scorecard = {};
  for (const { id } of CRITERIA) {
    const v = (o as Record<string, unknown>)[id];
    if (!v || typeof v !== "object") continue;
    const score = Number((v as { score?: unknown }).score);
    if (Number.isInteger(score) && score >= 1 && score <= 5) out[id] = { score, reason: String((v as { reason?: unknown }).reason ?? "").slice(0, 500) };
  }
  return out;
}

/** Weighted average (one decimal) of the criteria that have a score; null when none has. */
export function overallScore(card: Scorecard): { score: number | null; scored: number } {
  let sum = 0, weight = 0, scored = 0;
  for (const c of CRITERIA) {
    const v = card[c.id];
    if (!v) continue;
    sum += v.score * c.weight;
    weight += c.weight;
    scored++;
  }
  return { score: weight ? Math.round((sum / weight) * 10) / 10 : null, scored };
}
