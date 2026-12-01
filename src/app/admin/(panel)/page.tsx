import { requirePerm } from "@/lib/auth";
import { DateRangeField } from "@/features/admin/components/date-picker";
import Link from "next/link";
import { getDashboard } from "@/features/admin/dashboard-queries";
import { getSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import { statusInfo } from "@/lib/status-labels";
import { PageHeader, Panel, Badge } from "@/features/admin/components/ui";
import { TrendChart } from "@/features/admin/components/trend-chart";
import { AttentionStrip, Delta, KpiCard, type AttentionItem } from "@/features/admin/components/dashboard-widgets";
import { tr } from "@/lib/i18n-core";
import { getSetupChecklist } from "@/features/photos/queries";
import { SetupChecklist } from "@/features/photos/setup-checklist";

export const metadata = { title: "Dashboard" };
const DAY = 86400_000;
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ range?: string; from?: string; to?: string; denied?: string; compare?: string }> }) {
  const user = await requirePerm("dashboard.view");
  const sp = await searchParams;
  const s = await getSettings();
  const now = Date.now();
  const endOfToday = Math.floor(now / DAY) * DAY + DAY;
  let from: number, to = endOfToday;
  const presets: Record<string, number> = { "7": 7, "30": 30, "90": 90, today: 1 };
  if (sp.from && Date.parse(sp.from)) {
    from = Date.parse(`${sp.from}T00:00:00Z`);
    if (sp.to && Date.parse(sp.to)) to = Date.parse(`${sp.to}T00:00:00Z`) + DAY;
  } else from = endOfToday - (presets[sp.range ?? "30"] ?? 30) * DAY;
  const [d, setup] = await Promise.all([getDashboard(from, to, user.role), getSetupChecklist()]);
  const cur = s.store.currency;
  const f = (n: number) => formatMoney(n, cur, "en");
  const active = sp.from ? "custom" : sp.range ?? "30";
  const compare = sp.compare !== "0";
  const chip = (k: string, l: string) => <Link key={k} href={`?range=${k}${compare ? "" : "&compare=0"}`} aria-current={active === k ? "true" : undefined} className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${active === k ? "border-brand bg-brand text-brand-ink" : "border-line bg-surface hover:bg-sunken"}`}>{l}</Link>;
  const days = Math.round((to - from) / DAY);
  const avg = d.orders ? Math.round(d.revenue / d.orders) : 0;
  const pAvg = d.prev.orders ? Math.round(d.prev.revenue / d.prev.orders) : 0;
  const dl = (cur: number, prev: number, kind: "rel" | "points" = "rel", goodWhen: "up" | "down" = "up") => (compare ? <Delta cur={cur} prev={prev} kind={kind} goodWhen={goodWhen} /> : undefined);
  const a = d.attention;
  const items: AttentionItem[] = [
    ...(a.pending != null ? [{ key: "pending", label: "Orders to confirm", count: a.pending, href: "/admin/orders", hint: "New and waiting for a call", tone: "danger" as const }] : []),
    ...(a.shipErrors != null ? [{ key: "ship", label: "Carrier problems", count: a.shipErrors, href: "/admin/orders", hint: "Shipment could not be created", tone: "danger" as const }] : []),
    ...(a.abandoned != null ? [{ key: "ab", label: "Abandoned checkouts", count: a.abandoned, href: "/admin/abandoned", hint: "Customers to call back", tone: "warn" as const }] : []),
    ...(a.outOfStock != null ? [{ key: "out", label: "Out of stock", count: a.outOfStock, href: "/admin/products?stock=out", hint: "Published but unavailable", tone: "danger" as const }] : []),
    ...(a.lowStock != null ? [{ key: "low", label: "Low stock", count: a.lowStock, href: "/admin/products?stock=low", hint: "Running out soon", tone: "warn" as const }] : []),
    ...(a.reviews != null ? [{ key: "rev", label: "Reviews to moderate", count: a.reviews, href: "/admin/reviews", hint: "Waiting for approval", tone: "warn" as const }] : []),
  ];
  const showAttention = items.length > 0;
  return (
    <div className="space-y-3">
      <PageHeader title="Dashboard" sub={`${day(from)} → ${day(to - DAY)} · ${days} day${days === 1 ? "" : "s"} (UTC)${compare ? " · vs the previous period" : ""}`} actions={<>
        {chip("today", "Today")}{chip("7", "7 days")}{chip("30", "30 days")}{chip("90", "90 days")}
        <form method="get" role="search" className="flex flex-wrap items-center gap-2">
          <div className="w-56"><DateRangeField from={sp.from} to={sp.to} /></div>
          <input type="hidden" name="compare" value="0" />
          <label className="flex cursor-pointer items-center gap-1.5 text-sm font-semibold"><input type="checkbox" name="compare" value="1" defaultChecked={compare} className="size-4 accent-[var(--brand)]" />Compare</label>
          <button className="btn btn-primary btn-sm">Apply</button>
        </form>
      </>} />
      <SetupChecklist {...setup} />
      {sp.denied && <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm font-medium text-danger">Your role can’t open that page.</p>}
      {showAttention && <AttentionStrip items={items} />}
      <section aria-label="Key figures" className="grid grid-cols-2 gap-2 md:grid-cols-4 2xl:grid-cols-8">
        <KpiCard label="Orders today" value={d.today} sub={`${d.pendingConfirm} waiting for confirmation`} href="/admin/orders" />
        <KpiCard label="Orders" value={d.orders} delta={dl(d.orders, d.prev.orders)} spark={d.series.map((x) => x.orders)} sub={compare ? `${d.prev.orders} before` : undefined} />
        <KpiCard label="Revenue" value={<bdi dir="ltr">{f(d.revenue)}</bdi>} delta={dl(d.revenue, d.prev.revenue)} spark={d.series.map((x) => x.revenue)} sub="excl. cancelled / refunded" />
        <KpiCard label="Cash collected" value={<bdi dir="ltr">{f(d.collected)}</bdi>} tone="ok" delta={dl(d.collected, d.prev.collected)} sub={compare ? <bdi dir="ltr">{f(d.prev.collected)} before</bdi> : undefined} />
        <KpiCard label="Confirmation rate" value={`${d.confirmationRate}%`} delta={dl(d.confirmationRate, d.prev.confirmationRate, "points")} sub="confirmed / placed" />
        <KpiCard label="Delivery rate" value={`${d.deliveryRate}%`} tone="ok" delta={dl(d.deliveryRate, d.prev.deliveryRate, "points")} sub="delivered / shipped" />
        <KpiCard label="Return rate" value={`${d.returnRate}%`} tone={d.returnRate > 15 ? "danger" : undefined} delta={dl(d.returnRate, d.prev.returnRate, "points", "down")} sub="returned / shipped" />
        <KpiCard label="Avg. order" value={<bdi dir="ltr">{d.orders ? f(avg) : "—"}</bdi>} delta={d.orders && d.prev.orders ? dl(avg, pAvg) : undefined} spark={d.series.map((x) => (x.orders ? Math.round(x.revenue / x.orders) : 0))} />
      </section>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2 lg:grid-cols-2 2xl:grid-cols-4">
        <Panel title="Orders per day" className="2xl:col-span-2"><TrendChart label="Orders per day" kind="count" currency={cur} compare={compare} data={d.series.map((x, i) => ({ label: x.day, value: x.orders, prev: d.prev.prevSeries[i]?.orders }))} /></Panel>
        <Panel title="Revenue per day" className="2xl:col-span-2"><TrendChart label="Revenue per day" kind="money" currency={cur} compare={compare} data={d.series.map((x, i) => ({ label: x.day, value: x.revenue, prev: d.prev.prevSeries[i]?.revenue }))} /></Panel>
        <Panel className="2xl:col-span-2" title="Top products" actions={<Link href="/admin/products" className="text-sm font-bold text-brand hover:underline">All products</Link>}>
          {d.topProducts.length === 0 ? <p className="text-sm text-muted">No sales in this range.</p> : (
            <ol className="space-y-1.5">{d.topProducts.map((p, i) => (
              <li key={i} className="text-sm">
                <div className="mb-1 flex items-baseline justify-between gap-3"><span className="min-w-0 truncate font-semibold"><span className="num me-2 text-muted">{i + 1}</span>{tr(p.name, "en")}</span><span className="num shrink-0 text-muted">{p.qty} sold · <bdi dir="ltr">{f(p.revenue)}</bdi></span></div>
                <div className="h-1.5 rounded-full bg-sunken" aria-hidden><div className="h-full rounded-full bg-brand" style={{ width: `${(p.qty / d.topProducts[0]!.qty) * 100}%` }} /></div>
              </li>
            ))}</ol>
          )}
        </Panel>
        <Panel className="2xl:col-span-2" title="Top cities">
          {d.topCities.length === 0 ? <p className="text-sm text-muted">No orders in this range.</p> : <ol className="space-y-1.5">{d.topCities.map((c, i) => <li key={c.city || i} className="text-sm"><div className="mb-1 flex justify-between gap-3"><span className="font-semibold"><span className="num me-2 text-muted">{i + 1}</span>{c.city || "Unknown"}</span><span className="num text-muted">{c.orders} · {Math.round((c.orders / Math.max(1, d.orders)) * 100)}%</span></div><div className="h-1.5 rounded-full bg-sunken" aria-hidden><div className="h-full rounded-full bg-brand" style={{ width: `${(c.orders / d.topCities[0]!.orders) * 100}%` }} /></div></li>)}</ol>}
        </Panel>
        <Panel title="Latest orders" className="lg:col-span-2 2xl:col-span-4" actions={<Link href="/admin/orders" className="text-sm font-bold text-brand hover:underline">View all</Link>}>
          {d.recent.length === 0 ? <p className="text-sm text-muted">No orders yet. Share your store link to get started.</p> : <ul className="divide-y divide-line">{d.recent.map((o) => { const i = statusInfo(s, o.status, "en"); return <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1 text-sm"><Link href={`/admin/orders/${o.id}`} className="num font-extrabold text-brand hover:underline">#{o.number}</Link><span className="min-w-0 flex-1 truncate">{o.name}</span><span className="num hidden text-xs text-muted sm:inline">{new Date(o.createdAt).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })}</span><Badge color={i.color}>{i.label}</Badge><bdi dir="ltr" className="num w-24 text-end font-bold">{f(o.total)}</bdi></li>; })}</ul>}
        </Panel>
      </div>
    </div>
  );
}
