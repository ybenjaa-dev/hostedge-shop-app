/** Orders → confirmed → delivered per page. Pure. */
export type AngleStats = { orders: number; confirmed: number; delivered: number };

const CONFIRMED = new Set(["confirmed", "ready_to_ship", "shipped", "out_for_delivery", "delivered", "delivery_failed", "returned", "return_received", "refunded"]);

export function countStats(rows: { angle: string; status: string; n: number }[]): Record<string, AngleStats> {
  const out: Record<string, AngleStats> = {};
  for (const r of rows) {
    const s = (out[r.angle] ??= { orders: 0, confirmed: 0, delivered: 0 });
    s.orders += r.n;
    if (CONFIRMED.has(r.status)) s.confirmed += r.n;
    if (r.status === "delivered") s.delivered += r.n;
  }
  return out;
}
