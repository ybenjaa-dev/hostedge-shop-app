/** Markdown summaries of lab items, for people to copy and for AI agents to read. Pure. */
import { BASIS_LABEL, decide, planVerdict, totals, unitMath } from "./economics";
import { CRITERIA, overallScore } from "./score";
import { LINK_LABEL, NOTE_META, STATUS_META } from "./constants";
import { plain } from "./markdown";
import type { LabFull } from "./server";

export type Money = (minor: number | null) => string;

const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n+/g, " ") || "—";
const row = (cells: string[]) => `| ${cells.map(cell).join(" | ")} |`;

export function facts(item: LabFull, money: Money) {
  const e = item.economics, math = unitMath(e), t = totals(item.results, e);
  const priced = !!(e.sellPrice && e.productCost);
  const score = overallScore(item.scorecard);
  const ad = item.adList[0];
  return {
    stage: STATUS_META[item.status].label,
    score: score.score === null ? "Not scored" : `${score.score} / 5 (${score.scored} of ${CRITERIA.length})`,
    sellPrice: e.sellPrice ? money(e.sellPrice) : "—",
    productCost: e.productCost ? money(e.productCost) : "—",
    margin: priced ? `${money(math.margin)} (${math.marginPct}%)` : "Cost or price missing",
    breakevenCpl: priced ? money(math.breakevenCpl) : "—",
    breakevenCpa: priced ? money(math.breakevenCpa) : "—",
    adCost: e.cpl ? money(e.cpl) : "—",
    otherCosts: e.otherCosts.length ? e.otherCosts.map((c) => `${c.name || "Cost"} ${money(c.amount)} (${BASIS_LABEL[c.basis].toLowerCase()})`).join(", ") : "None",
    verdict: priced ? `${planVerdict(e).title}: ${planVerdict(e).reasons[0] ?? ""}` : "Cost or price missing",
    ads: item.adList.length ? `${item.adList.length} recorded` : "None",
    bestAd: ad ? `${ad.advertiser || ad.libraryId || "Unnamed"}: ${ad.strength.label.toLowerCase()} (${ad.strength.reason})` : "—",
    links: item.linkList.length ? Object.entries(item.linkList.reduce<Record<string, number>>((m, l) => ({ ...m, [l.type]: (m[l.type] ?? 0) + 1 }), {})).map(([k, n]) => `${n} ${(LINK_LABEL[k as keyof typeof LINK_LABEL] ?? k).toLowerCase()}`).join(", ") : "None",
    results: item.results.length ? `${money(t.spend)} spent, ${t.leads} leads, ${t.delivered} delivered, profit ${money(t.profit)}` : "Not tested",
    advice: decide(item.results, e).title,
  };
}
export const FACT_ROWS = [
  ["stage", "Stage"], ["score", "Score"], ["verdict", "Verdict"], ["sellPrice", "Sell price"], ["productCost", "Product cost"], ["margin", "Margin per delivery"], ["breakevenCpl", "Breakeven per lead"],
  ["breakevenCpa", "Breakeven per delivery"], ["adCost", "Ad cost per lead"], ["otherCosts", "Other costs"], ["ads", "Ads"], ["bestAd", "Strongest ad"], ["links", "Links"], ["results", "Results"], ["advice", "Advice"],
] as const;

export const highlights = (item: LabFull, max = 4) => item.noteList.slice(0, max).map((n) => `${n.pinned ? "★ " : ""}${NOTE_META[n.type].label}: ${plain(`${n.title ? `${n.title}. ` : ""}${n.body}`, 180)}`);

export function compareMarkdown(items: LabFull[], money: Money): string {
  const all = items.map((i) => facts(i, money));
  const out = ["# Product comparison", "", row(["Fact", ...items.map((i) => i.name)]), row(["---", ...items.map(() => "---")]), ...FACT_ROWS.map(([k, label]) => row([label, ...all.map((f) => f[k])]))];
  out.push("", "## Scorecard", "", row(["Criterion (5 = best)", ...items.map((i) => i.name)]), row(["---", ...items.map(() => "---")]),
    ...CRITERIA.map((c) => row([c.label, ...items.map((i) => { const v = i.scorecard[c.id]; return v ? `${v.score}${v.reason ? `: ${v.reason}` : ""}` : ""; })])));
  out.push("", "## Notes");
  for (const i of items) out.push("", `### ${i.name}`, ...(highlights(i).length ? highlights(i).map((h) => `- ${h}`) : ["- No notes"]));
  out.push("", "_Ad strength is a heuristic from days running and copies, not proof of sales._");
  return out.join("\n");
}

export function itemMarkdown(item: LabFull, money: Money): string {
  const f = facts(item, money);
  const out = [`# ${item.name}`, item.niche, "", ...FACT_ROWS.map(([k, label]) => `- **${label}:** ${f[k]}`)];
  if (item.notes) out.push("", "## Summary", item.notes);
  const scored = CRITERIA.filter((c) => item.scorecard[c.id]);
  if (scored.length) out.push("", "## Scorecard", ...scored.map((c) => `- ${c.label}: ${item.scorecard[c.id]!.score}/5 ${item.scorecard[c.id]!.reason}`.trim()));
  if (item.adList.length) out.push("", "## Ads", ...item.adList.map((a) => `- ${a.advertiser || "Unknown advertiser"} ${a.libraryId ? `(library ID ${a.libraryId})` : ""}: ${a.strength.label}, ${a.strength.reason}${a.headline ? `. “${a.headline}”` : ""}${a.url ? ` ${a.url}` : ""}`));
  if (item.linkList.length) out.push("", "## Links", ...item.linkList.map((l) => `- ${LINK_LABEL[l.type as keyof typeof LINK_LABEL] ?? l.type}: ${l.url}${l.label ? ` (${l.label})` : ""}`));
  if (item.noteList.length) out.push("", "## Notes", ...item.noteList.flatMap((n) => ["", `### ${NOTE_META[n.type].label}: ${n.title || "Untitled"}`, n.body]));
  return out.filter((l, i) => !(i === 1 && !l)).join("\n");
}
