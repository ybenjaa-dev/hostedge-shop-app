/** Everything the lab knows about one product, as plain data for a model. No customer or order data is ever included. Pure. */
export type BriefSource = {
  name: string; niche: string; notes: string;
  economics: Record<string, unknown>;
  scorecard: Partial<Record<string, { score: number; reason: string }>>;
  noteList: { type: string; title: string; body: string }[];
  linkList: { type: string; label: string; url: string }[];
  adList: { advertiser: string; countries: string[]; days: number | null; duplicates: number; primaryText: string; headline: string; cta: string; landingTitle: string; landingPrice: string; landingUrl: string; notes: string }[];
  creativeList: { language: string; platform: string; hook: string; primaryText: string; headline: string; cta: string }[];
};
export type Landing = { url: string; title: string; price: string };

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);
const compact = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== "" && v !== null && v !== undefined && !(Array.isArray(v) && !v.length)));

export type BriefContext = { currency: string; country: string; sellPrice: string };

export function buildBrief(item: BriefSource, ctx: BriefContext, landing: Landing[] = []) {
  return compact({
    product: item.name,
    niche: item.niche,
    market: ctx.country,
    payment: "cash on delivery",
    sellPrice: ctx.sellPrice ? `${ctx.sellPrice} ${ctx.currency}` : "",
    summary: cut(item.notes, 6000),
    economics: compact(item.economics),
    scorecard: compact(item.scorecard),
    notes: item.noteList.slice(0, 20).map((n) => compact({ type: n.type, title: n.title, body: cut(n.body, 2000) })),
    links: item.linkList.slice(0, 40).map((l) => compact({ type: l.type, label: cut(l.label, 200), url: cut(l.url, 300) })),
    competitorAds: item.adList.slice(0, 20).map((a) => compact({ advertiser: a.advertiser, countries: a.countries, daysRunning: a.days, copies: a.duplicates, text: cut(a.primaryText, 800), headline: a.headline, cta: a.cta, pageTitle: a.landingTitle, pagePrice: a.landingPrice, notes: cut(a.notes, 400) })),
    ownAdDrafts: item.creativeList.slice(0, 20).map((c) => compact({ language: c.language, platform: c.platform, hook: c.hook, text: cut(c.primaryText, 600), headline: c.headline })),
    sellerPages: landing.map((l) => compact({ url: l.url, title: cut(l.title, 200), price: l.price })),
  });
}
export type Brief = ReturnType<typeof buildBrief>;

/** JSON in tags; "<" is escaped so nothing inside the data can close the tag and pose as instructions. */
export const dataBlock = (tag: string, data: unknown) => `<${tag}>\n${JSON.stringify(data, null, 1).replace(/</g, "\\u003c")}\n</${tag}>`;
