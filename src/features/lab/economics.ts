/** Cash-on-delivery unit economics. Pure; money is integer minor units, rates are percentages 0–100. */
export type Economics = {
  productCost: number; shipping: number; confirmationFee: number; packaging: number; returnCost: number; sellPrice: number;
  confirmRate: number; deliveryRate: number;
  /** Expected ad cost per lead; 0 = not entered. */
  cpl: number;
  otherCosts: OtherCost[];
};
export const COST_BASES = ["lead", "confirmed", "delivered", "fixed"] as const;
export type CostBasis = (typeof COST_BASES)[number];
export const BASIS_LABEL: Record<CostBasis, string> = { lead: "Per lead", confirmed: "Per confirmed", delivered: "Per delivered", fixed: "Once per test" };
export type OtherCost = { name: string; amount: number; basis: CostBasis };
export const DEFAULT_ECONOMICS: Economics = { productCost: 0, shipping: 0, confirmationFee: 0, packaging: 0, returnCost: 0, sellPrice: 0, confirmRate: 60, deliveryRate: 60, cpl: 0, otherCosts: [] };

export function parseEconomics(raw: unknown): Economics {
  let o: Record<string, unknown> = {};
  if (typeof raw === "string") { try { o = JSON.parse(raw) as Record<string, unknown>; } catch { o = {}; } }
  else if (raw && typeof raw === "object") o = raw as Record<string, unknown>;
  const out = { ...DEFAULT_ECONOMICS };
  for (const k of Object.keys(out) as (keyof Economics)[]) {
    if (k === "otherCosts") continue;
    const v = o[k];
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) out[k] = k === "confirmRate" || k === "deliveryRate" ? Math.min(100, v) : Math.round(v);
  }
  out.otherCosts = (Array.isArray(o.otherCosts) ? (o.otherCosts as unknown[]) : []).flatMap((x) => {
    const c = (x ?? {}) as Partial<OtherCost>;
    return typeof c.amount === "number" && Number.isFinite(c.amount) && c.amount >= 0 && COST_BASES.includes(c.basis as CostBasis)
      ? [{ name: String(c.name ?? "").slice(0, 60), amount: Math.round(c.amount), basis: c.basis as CostBasis }] : [];
  }).slice(0, 20);
  return out;
}

/** Sum of the other costs charged on one basis. */
export const otherSum = (e: Economics, basis: CostBasis) => e.otherCosts.reduce((n, c) => n + (c.basis === basis ? c.amount : 0), 0);

/** Unrounded: what one lead earns before ads and one-off costs, and its parts. */
function leadParts(e: Economics) {
  const c = e.confirmRate / 100, d = e.deliveryRate / 100;
  const margin = e.sellPrice - e.productCost - e.shipping - e.packaging - e.confirmationFee - otherSum(e, "confirmed") - otherSum(e, "delivered");
  const returnLoss = e.returnCost + e.packaging + e.confirmationFee + otherSum(e, "confirmed");
  return { c, d, margin, returnLoss, perLead: c * d * margin - c * (1 - d) * returnLoss - otherSum(e, "lead") };
}

export type UnitMath = {
  /** Profit on one delivered order before ads. */
  margin: number;
  marginPct: number;
  /** Most you can pay for one lead (order form submitted) without losing money. */
  breakevenCpl: number;
  /** The same expressed per delivered order. */
  breakevenCpa: number;
  /** Share of leads that end up delivered, 0–1. */
  deliveredPerLead: number;
};

/**
 * Per lead: c = confirmed share, d = delivered share of shipped.
 * Delivered orders earn the price minus product, delivery, packaging and confirmation.
 * Returned parcels cost the return fee, packaging and confirmation (the goods go back to stock).
 */
export function unitMath(e: Economics): UnitMath {
  const { c, d, margin, perLead } = leadParts(e);
  const deliveredPerLead = c * d;
  const breakevenCpl = Math.max(0, Math.round(perLead));
  return {
    margin,
    marginPct: e.sellPrice ? Math.round((margin / e.sellPrice) * 100) : 0,
    breakevenCpl,
    breakevenCpa: deliveredPerLead ? Math.max(0, Math.round(perLead / deliveredPerLead)) : 0,
    deliveredPerLead,
  };
}

export type ResultRow = { spend: number; leads: number; confirmed: number; delivered: number; returned: number; revenue: number };
export type Totals = ResultRow & { cpl: number | null; cpa: number | null; roas: number | null; profit: number; confirmRate: number | null; deliveryRate: number | null };

export function totals(rows: ResultRow[], e: Economics): Totals {
  const t: ResultRow = { spend: 0, leads: 0, confirmed: 0, delivered: 0, returned: 0, revenue: 0 };
  for (const r of rows) for (const k of Object.keys(t) as (keyof ResultRow)[]) t[k] += r[k];
  const ran = !!(t.leads || t.spend || t.delivered || t.confirmed || t.returned);
  const costs = t.delivered * (e.productCost + e.shipping + e.packaging + otherSum(e, "delivered")) + t.confirmed * (e.confirmationFee + otherSum(e, "confirmed"))
    + t.returned * (e.returnCost + e.packaging) + t.leads * otherSum(e, "lead") + (ran ? otherSum(e, "fixed") : 0);
  const resolved = t.delivered + t.returned;
  return {
    ...t,
    cpl: t.leads ? Math.round(t.spend / t.leads) : null,
    cpa: t.delivered ? Math.round(t.spend / t.delivered) : null,
    roas: t.spend ? Math.round((t.revenue / t.spend) * 100) / 100 : null,
    profit: t.revenue - t.spend - costs,
    confirmRate: t.leads ? Math.round((t.confirmed / t.leads) * 100) : null,
    deliveryRate: resolved ? Math.round((t.delivered / resolved) * 100) : null,
  };
}

export type Hint = { verdict: "collect" | "kill" | "keep" | "scale"; title: string; reason: string };
export const MIN_LEADS = 20;
export const MIN_RESOLVED = 15;

/**
 * Transparent rules, in order:
 * 1. No price, no product cost or no margin → fix the numbers first.
 * 2. Spent 2× the breakeven CPA with no lead → kill.
 * 3. Fewer than 20 leads → keep collecting data.
 * 4. Once 15 parcels are resolved (delivered or returned), the real confirmation and delivery rates replace the expected ones.
 * 5. Cost per lead more than 20 % above breakeven → kill; 30 % or more below → scale; in between → keep and improve.
 */
export function decide(rows: ResultRow[], e: Economics): Hint {
  const planned = unitMath(e);
  if (!e.sellPrice || !e.productCost || planned.margin <= 0) return { verdict: "collect", title: "Fix the numbers first", reason: "Enter the product cost and a sell price that leaves a positive margin in Economics." };
  const t = totals(rows, e);
  if (!t.leads && t.spend >= 2 * planned.breakevenCpa && t.spend > 0) return { verdict: "kill", title: "Kill", reason: "Twice the breakeven cost per order spent and not one lead." };
  if (t.leads < MIN_LEADS) return { verdict: "collect", title: "Keep testing", reason: `Only ${t.leads} lead(s) so far. Wait for at least ${MIN_LEADS} before deciding.` };
  const real = t.delivered + t.returned >= MIN_RESOLVED && t.confirmRate !== null && t.deliveryRate !== null;
  const m = real ? unitMath({ ...e, confirmRate: t.confirmRate!, deliveryRate: t.deliveryRate! }) : planned;
  const basis = real ? "your real confirmation and delivery rates" : "the expected confirmation and delivery rates";
  const cpl = t.cpl ?? 0;
  if (cpl > m.breakevenCpl * 1.2) return { verdict: "kill", title: "Kill or change the offer", reason: `Cost per lead is more than 20 % above breakeven, using ${basis}.` };
  if (cpl <= m.breakevenCpl * 0.7) return { verdict: "scale", title: "Scale", reason: `Cost per lead is at least 30 % under breakeven, using ${basis}.` };
  return { verdict: "keep", title: "Keep and improve", reason: `Cost per lead is close to breakeven, using ${basis}. Try new creatives or a better offer.` };
}

export type Funnel = { leads: number; confirmed: number; delivered: number; returned: number; revenue: number; product: number; delivery: number; packaging: number; confirmation: number; returns: number; ads: number; other: number; others: { name: string; total: number }[]; profit: number; roas: number | null };

/** What `leads` order forms turn into. Matches unitMath: packaging and confirmation are paid on every confirmed parcel, the return fee on returned ones. */
export function funnel(e: Economics, leads = 100, cpl = e.cpl): Funnel {
  const confirmed = leads * (e.confirmRate / 100);
  const delivered = confirmed * (e.deliveryRate / 100);
  const returned = confirmed - delivered;
  const revenue = Math.round(delivered * e.sellPrice);
  const product = Math.round(delivered * e.productCost);
  const delivery = Math.round(delivered * e.shipping);
  const packaging = Math.round(confirmed * e.packaging);
  const confirmation = Math.round(confirmed * e.confirmationFee);
  const returns = Math.round(returned * e.returnCost);
  const ads = Math.round(leads * cpl);
  const times: Record<CostBasis, number> = { lead: leads, confirmed, delivered, fixed: leads > 0 ? 1 : 0 };
  const others = e.otherCosts.map((c) => ({ name: c.name || BASIS_LABEL[c.basis], total: Math.round(c.amount * times[c.basis]) }));
  const other = others.reduce((n, o) => n + o.total, 0);
  return { leads, confirmed, delivered, returned, revenue, product, delivery, packaging, confirmation, returns, ads, other, others, profit: revenue - product - delivery - packaging - confirmation - returns - ads - other, roas: ads ? Math.round((revenue / ads) * 100) / 100 : null };
}

const clampRate = (n: number) => Math.min(100, Math.max(0, n));
export const SCENARIOS = [["pessimistic", "Pessimistic", -15, -10], ["expected", "Expected", 0, 0], ["optimistic", "Optimistic", 10, 10]] as const;

/** Same costs, confirmation and delivery rates moved down or up by fixed points. */
export function scenarios(e: Economics, cpl = e.cpl, leads = 100) {
  return SCENARIOS.map(([id, label, dc, dd]) => {
    const x = { ...e, confirmRate: clampRate(e.confirmRate + dc), deliveryRate: clampRate(e.deliveryRate + dd) };
    return { id, label, confirmRate: x.confirmRate, deliveryRate: x.deliveryRate, math: unitMath(x), funnel: funnel(x, leads, cpl) };
  });
}

/** Sell price moved by -20 % to +20 %, rounded to whole currency units (`unit` minor units each). */
export function priceWhatIf(e: Economics, unit = 100, cpl = e.cpl, leads = 100) {
  return [-20, -10, 0, 10, 20].map((pct) => {
    const sellPrice = pct === 0 ? e.sellPrice : Math.round((e.sellPrice * (100 + pct)) / 100 / unit) * unit;
    const x = { ...e, sellPrice };
    return { pct, sellPrice, math: unitMath(x), profit: funnel(x, leads, cpl).profit };
  });
}

/** What would have to be true to break even at the entered ad cost. `null` = impossible by that lever alone. */
export function requirements(e: Economics) {
  const { c, d, margin, returnLoss } = leadParts(e);
  const fixedPerLead = otherSum(e, "lead") + e.cpl;
  const maxCpl = unitMath(e).breakevenCpl;
  const deliveredCosts = e.sellPrice - margin;
  const minPrice = c * d ? Math.ceil(deliveredCosts + (c * (1 - d) * returnLoss + fixedPerLead) / (c * d)) : null;
  const need = c * (margin + returnLoss) > 0 ? (c * returnLoss + fixedPerLead) / (c * (margin + returnLoss)) : null;
  return { maxCpl, comfortableCpl: Math.round(maxCpl * 0.7), minPrice, minDeliveryRate: need !== null && need <= 1 ? Math.ceil(need * 100) : null };
}

/** Leads (and ad budget) needed to reach a target net profit, one-off costs included. `null` = this setup never earns. */
export function leadsForProfit(e: Economics, target: number) {
  const net = leadParts(e).perLead - e.cpl;
  if (net <= 0) return null;
  const leads = Math.ceil((target + otherSum(e, "fixed")) / net);
  return { leads, budget: Math.round(leads * e.cpl) };
}

export type Verdict = { tone: "empty" | "bad" | "warn" | "ok"; title: string; reasons: string[] };
export const MIN_MARGIN_PCT = 35;
export const VERDICT_RULES = [
  "Not good: a lead earns nothing before ads, or the ad cost per lead is above breakeven.",
  `Borderline: no ad cost entered, ad cost above 70 % of breakeven, margin under ${MIN_MARGIN_PCT} % of the price, or the pessimistic case (confirmation −15, delivery −10 points) loses money.`,
  "Good: none of the above. These are planned numbers, not test results.",
];

export function planVerdict(e: Economics): Verdict {
  if (!e.sellPrice || !e.productCost) return { tone: "empty", title: "Add a sell price and product cost", reasons: ["The verdict needs both to mean anything."] };
  const m = unitMath(e);
  if (m.margin <= 0 || m.breakevenCpl <= 0) return { tone: "bad", title: "Not good", reasons: ["It loses money before any ad: costs and returns eat the whole sell price."] };
  if (e.cpl > m.breakevenCpl) return { tone: "bad", title: "Not good", reasons: ["Your ad cost per lead is above breakeven, so every lead loses money."] };
  const reasons: string[] = [];
  if (!e.cpl) reasons.push("No ad cost per lead entered yet.");
  if (e.cpl > m.breakevenCpl * 0.7) reasons.push("Ad cost per lead is within 30 % of breakeven, so a small slip loses money.");
  if (m.marginPct < MIN_MARGIN_PCT) reasons.push(`Margin before ads is under ${MIN_MARGIN_PCT} % of the price.`);
  const low = scenarios(e)[0]!;
  if (low.math.breakevenCpl <= e.cpl) reasons.push("The pessimistic case loses money.");
  if (reasons.length) return { tone: "warn", title: "Borderline", reasons };
  return { tone: "ok", title: "Good", reasons: [`Ad cost is comfortably under breakeven, margin is ${m.marginPct} % and the pessimistic case still holds.`] };
}

/** Typical Moroccan COD assumptions in major units (MAD). Only fills what is empty; costs of the product itself are never guessed. */
export const TYPICAL_MA = { shipping: 35, packaging: 5, confirmationFee: 10, returnCost: 15, confirmRate: 60, deliveryRate: 65, cpl: 20 } as const;
