import "server-only";
import { getEnv } from "@/lib/env";
import { ensureSchema } from "@/db/ensure-schema";
import { can, type Role } from "@/lib/permissions";
import { LOW_STOCK_AT } from "./notification-feed";

export type DashData = {
  orders: number; today: number; revenue: number; collected: number; pendingConfirm: number;
  confirmationRate: number; deliveryRate: number; returnRate: number;
  series: { day: string; orders: number; revenue: number }[];
  topProducts: { name: string; qty: number; revenue: number }[];
  topCities: { city: string; orders: number }[];
  recent: { id: string; number: string; name: string; status: string; total: number; createdAt: number }[];
  /** Same figures for the equal-length window right before the range, so the cards can show a change. */
  prev: { orders: number; revenue: number; collected: number; confirmationRate: number; deliveryRate: number; returnRate: number; prevSeries: { orders: number; revenue: number }[] };
  /** Things waiting on someone. A field is null when the role can't see that area. */
  attention: { pending: number | null; abandoned: number | null; lowStock: number | null; outOfStock: number | null; reviews: number | null; shipErrors: number | null };
};

const DAY = 86400_000;

export async function getDashboard(from: number, to: number, role: Role): Promise<DashData> {
  await ensureSchema();
  const db = getEnv().DB;
  const range = "o.created_at >= ?1 AND o.created_at < ?2";
  const live = "o.status NOT IN ('cancelled','refunded')";
  const startToday = Math.floor(Date.now() / DAY) * DAY;
  const span = to - from, pFrom = from - span;
  const sumSql = (r: string) => `SELECT COUNT(*) AS orders,
        COALESCE(SUM(CASE WHEN ${live} THEN o.total END),0) AS revenue,
        COALESCE(SUM(o.cash_collected),0) AS collected,
        SUM(CASE WHEN EXISTS (SELECT 1 FROM order_history h WHERE h.order_id=o.id AND h.to_status='confirmed') THEN 1 ELSE 0 END) AS confirmed,
        SUM(CASE WHEN EXISTS (SELECT 1 FROM order_history h WHERE h.order_id=o.id AND h.to_status='shipped') THEN 1 ELSE 0 END) AS shipped,
        SUM(CASE WHEN o.status='delivered' THEN 1 ELSE 0 END) AS delivered,
        SUM(CASE WHEN o.status IN ('returned','return_received') THEN 1 ELSE 0 END) AS returned
      FROM orders o WHERE ${r}`;
  const att: { k: string; stmt: D1PreparedStatement }[] = [];
  if (can(role, "orders.view")) {
    att.push({ k: "pending", stmt: db.prepare("SELECT COUNT(*) AS n FROM orders WHERE status IN ('new','pending_confirmation')") });
    att.push({ k: "ship", stmt: db.prepare("SELECT COUNT(*) AS n FROM orders WHERE shipment_error IS NOT NULL AND shipment_error != '' AND status IN ('new','pending_confirmation','confirmed','ready_to_ship')") });
  }
  if (can(role, "abandoned.view")) att.push({ k: "ab", stmt: db.prepare("SELECT COUNT(*) AS n FROM abandoned_orders WHERE recovered = 0") });
  if (can(role, "products.view")) {
    const base = "p.status = 'published' AND p.track_stock = 1";
    att.push({ k: "low", stmt: db.prepare(`SELECT (SELECT COUNT(*) FROM products p WHERE ${base} AND p.stock <= ?1 AND p.stock > 0 AND NOT EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id)) + (SELECT COUNT(*) FROM product_variants v JOIN products p ON p.id = v.product_id WHERE ${base} AND v.stock <= ?1 AND v.stock > 0) AS n`).bind(LOW_STOCK_AT) });
    att.push({ k: "out", stmt: db.prepare(`SELECT (SELECT COUNT(*) FROM products p WHERE ${base} AND p.stock <= 0 AND NOT EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id)) + (SELECT COUNT(*) FROM product_variants v JOIN products p ON p.id = v.product_id WHERE ${base} AND v.stock <= 0) AS n`) });
  }
  if (can(role, "reviews.moderate")) att.push({ k: "rev", stmt: db.prepare("SELECT COUNT(*) AS n FROM reviews WHERE status = 'pending'") });
  const [sum, today, series, prod, cities, recent, pend, psum, pseries, ...attRes] = await db.batch([
    db.prepare(`SELECT COUNT(*) AS orders,
        COALESCE(SUM(CASE WHEN ${live} THEN o.total END),0) AS revenue,
        COALESCE(SUM(o.cash_collected),0) AS collected,
        SUM(CASE WHEN EXISTS (SELECT 1 FROM order_history h WHERE h.order_id=o.id AND h.to_status='confirmed') THEN 1 ELSE 0 END) AS confirmed,
        SUM(CASE WHEN EXISTS (SELECT 1 FROM order_history h WHERE h.order_id=o.id AND h.to_status='shipped') THEN 1 ELSE 0 END) AS shipped,
        SUM(CASE WHEN o.status='delivered' THEN 1 ELSE 0 END) AS delivered,
        SUM(CASE WHEN o.status IN ('returned','return_received') THEN 1 ELSE 0 END) AS returned
      FROM orders o WHERE ${range}`).bind(from, to),
    db.prepare("SELECT COUNT(*) AS n FROM orders WHERE created_at >= ?").bind(startToday),
    db.prepare(`SELECT strftime('%Y-%m-%d', o.created_at/1000, 'unixepoch') AS day, COUNT(*) AS orders, COALESCE(SUM(CASE WHEN ${live} THEN o.total END),0) AS revenue FROM orders o WHERE ${range} GROUP BY day ORDER BY day`).bind(from, to),
    db.prepare(`SELECT i.name, SUM(i.qty) AS qty, SUM(i.price*i.qty) AS revenue FROM order_items i JOIN orders o ON o.id=i.order_id WHERE ${range} AND ${live} GROUP BY i.product_id, i.name ORDER BY qty DESC LIMIT 5`).bind(from, to),
    db.prepare(`SELECT o.city, COUNT(*) AS orders FROM orders o WHERE ${range} GROUP BY o.city ORDER BY orders DESC LIMIT 5`).bind(from, to),
    db.prepare("SELECT id, number, name, status, total, created_at AS createdAt FROM orders ORDER BY created_at DESC LIMIT 6"),
    db.prepare("SELECT COUNT(*) AS n FROM orders WHERE status IN ('new','pending_confirmation')"),
    db.prepare(sumSql(range)).bind(pFrom, from),
    db.prepare(`SELECT strftime('%Y-%m-%d', o.created_at/1000, 'unixepoch') AS day, COUNT(*) AS orders, COALESCE(SUM(CASE WHEN ${live} THEN o.total END),0) AS revenue FROM orders o WHERE ${range} GROUP BY day ORDER BY day`).bind(pFrom, from),
    ...att.map((a) => a.stmt),
  ]);
  const s = (sum!.results as Record<string, number>[])[0] ?? {};
  const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);
  // fill empty days so the chart is continuous
  const map = new Map((series!.results as { day: string; orders: number; revenue: number }[]).map((r) => [r.day, r]));
  const filled: DashData["series"] = [];
  for (let t = Math.floor(from / DAY) * DAY; t < to && filled.length < 120; t += DAY) {
    const day = new Date(t).toISOString().slice(0, 10);
    filled.push(map.get(day) ?? { day, orders: 0, revenue: 0 });
  }
  const ps = (psum!.results as Record<string, number>[])[0] ?? {};
  const pmap = new Map((pseries!.results as { day: string; orders: number; revenue: number }[]).map((r) => [r.day, r]));
  const prevSeries: { orders: number; revenue: number }[] = [];
  for (let t = Math.floor(pFrom / DAY) * DAY; t < from && prevSeries.length < 120; t += DAY) {
    const r = pmap.get(new Date(t).toISOString().slice(0, 10));
    prevSeries.push({ orders: r?.orders ?? 0, revenue: r?.revenue ?? 0 });
  }
  const n = (k: string): number | null => { const i = att.findIndex((a) => a.k === k); return i < 0 ? null : ((attRes[i]!.results as { n: number }[])[0]?.n ?? 0); };
  return {
    prev: { orders: ps.orders ?? 0, revenue: ps.revenue ?? 0, collected: ps.collected ?? 0, confirmationRate: pct(ps.confirmed ?? 0, ps.orders ?? 0), deliveryRate: pct(ps.delivered ?? 0, ps.shipped ?? 0), returnRate: pct(ps.returned ?? 0, ps.shipped ?? 0), prevSeries },
    attention: { pending: n("pending"), abandoned: n("ab"), lowStock: n("low"), outOfStock: n("out"), reviews: n("rev"), shipErrors: n("ship") },
    orders: s.orders ?? 0,
    today: (today!.results as { n: number }[])[0]?.n ?? 0,
    revenue: s.revenue ?? 0,
    collected: s.collected ?? 0,
    pendingConfirm: (pend!.results as { n: number }[])[0]?.n ?? 0,
    confirmationRate: pct(s.confirmed ?? 0, s.orders ?? 0),
    deliveryRate: pct(s.delivered ?? 0, s.shipped ?? 0),
    returnRate: pct(s.returned ?? 0, s.shipped ?? 0),
    series: filled,
    topProducts: prod!.results as DashData["topProducts"],
    topCities: cities!.results as DashData["topCities"],
    recent: recent!.results as DashData["recent"],
  };
}
