/** Cash-on-delivery unit economics. Pure; money is integer minor units, rates are percentages 0–100. */
export type Economics = {
  productCost: number; shipping: number; confirmationFee: number; packaging: number; returnCost: number; sellPrice: number;
  confirmRate: number; deliveryRate: number;
};
export const DEFAULT_ECONOMICS: Economics = { productCost: 0, shipping: 0, confirmationFee: 0, packaging: 0, returnCost: 0, sellPrice: 0, confirmRate: 60, deliveryRate: 60 };

export function parseEconomics(raw: unknown): Economics {
  let o: Record<string, unknown> = {};
  if (typeof raw === "string") { try { o = JSON.parse(raw) as Record<string, unknown>; } catch { o = {}; } }
  else if (raw && typeof raw === "object") o = raw as Record<string, unknown>;
  const out = { ...DEFAULT_ECONOMICS };
  for (const k of Object.keys(out) as (keyof Economics)[]) {
    const v = o[k];
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) out[k] = k === "confirmRate" || k === "deliveryRate" ? Math.min(100, v) : Math.round(v);
  }
  return out;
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
  const c = e.confirmRate / 100, d = e.deliveryRate / 100;
  const margin = e.sellPrice - e.productCost - e.shipping - e.packaging - e.confirmationFee;
  const perLead = c * d * margin - c * (1 - d) * (e.returnCost + e.packaging + e.confirmationFee);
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
  const costs = t.delivered * (e.productCost + e.shipping + e.packaging) + t.confirmed * e.confirmationFee + t.returned * (e.returnCost + e.packaging);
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
