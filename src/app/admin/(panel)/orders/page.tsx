import { requirePerm } from "@/lib/auth";
import { can, canSetStatus } from "@/lib/permissions";
import { DateRangeField } from "@/features/admin/components/date-picker";
import Link from "next/link";
import { listOrders, statusCounts } from "@/features/orders/queries";
import { parseSort } from "@/features/orders/sort";
import { getSettings } from "@/lib/settings";
import { ORDER_STATUSES } from "@/lib/order-status";
import { statusInfo } from "@/lib/status-labels";
import { getEnv } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import { OrdersTable } from "@/features/orders/components/orders-table";
import { PageHeader, Empty, Pager, FilterBar, FbItem, Stat } from "@/features/admin/components/ui";
import { ExportButton } from "@/features/admin/components/export-button";
import { bulkSendAction } from "@/features/orders/carrier-bridge";
import { Select } from "@/components/ui/select";

export const metadata = { title: "Orders" };
type SP = Record<string, string | undefined>;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requirePerm("orders.view");
  const sp = await searchParams;
  const s = await getSettings();
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const db = getEnv().DB;
  const sort = parseSort(sp.sort);
  const [{ rows, total, sumTotal, perPage }, counts, cities, carriers] = await Promise.all([
    listOrders({ status: sp.status, city: sp.city, carrier: sp.carrier, from: sp.from, to: sp.to, q: sp.q, page, sort }),
    statusCounts(),
    db.prepare("SELECT id, name FROM cities WHERE active = 1 ORDER BY name").all<{ id: string; name: string }>(),
    db.prepare("SELECT id FROM carriers WHERE enabled = 1").all<{ id: string }>(),
  ]);
  const labels = Object.fromEntries(ORDER_STATUSES.map((x) => [x, statusInfo(s, x, "en").label]));
  const colors = Object.fromEntries(ORDER_STATUSES.map((x) => [x, statusInfo(s, x, "en").color]));
  const qs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && k !== "page" && k !== "sort") as [string, string][]).toString();
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const today = new Date();
  const ago = (n: number) => day(new Date(today.getTime() - n * 86400_000));
  const presetHref = (from?: string, to?: string) => { const u = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && !["from", "to", "page"].includes(k)) as [string, string][]); if (from) u.set("from", from); if (to) u.set("to", to); const q = u.toString(); return q ? `?${q}` : "?"; };
  const presets: [string, string | undefined, string | undefined][] = [["Today", day(today), day(today)], ["Yesterday", ago(1), ago(1)], ["Last 7 days", ago(6), day(today)], ["Last 30 days", ago(29), day(today)], ["This month", `${day(today).slice(0, 8)}01`, day(today)]];
  const total_all = Object.values(counts).reduce((a, b) => a + b, 0);
  const toConfirm = (counts.new ?? 0) + (counts.pending_confirmation ?? 0) + (counts.no_answer ?? 0);
  const inTransit = (counts.shipped ?? 0) + (counts.out_for_delivery ?? 0);
  const filtered = !!(sp.status || sp.city || sp.carrier || sp.from || sp.to || sp.q);
  const tab = (key: string, label: string, n?: number) => (
    <Link key={key} href={key ? `?status=${key}` : "?"} className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${(sp.status ?? "") === key ? "border-brand bg-brand text-brand-ink" : "border-line bg-surface text-ink/80 hover:bg-sunken"}`}>{label}{n != null && <span className="num ms-1.5 opacity-70">{n}</span>}</Link>
  );
  return (
    <>
      <PageHeader title="Orders" sub={`${total} order${total === 1 ? "" : "s"}`} actions={can(me.role, "orders.export") && total > 0 ? <ExportButton href={`/admin/orders/export?${qs}`} count={qs ? total : undefined} noun="order" /> : undefined} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={filtered ? "Matching orders" : "Orders"} value={total} sub={filtered ? `of ${total_all} total` : "all time"} />
        <Stat label={filtered ? "Matching value" : "Order value"} value={formatMoney(sumTotal, s.store.currency, "en")} sub="to collect, before cancellations" />
        <Stat label="To confirm" value={toConfirm} sub="new, pending or no answer" tone={toConfirm ? "danger" : undefined} />
        <Stat label="In transit" value={inTransit} sub="shipped or out for delivery" />
      </div>
      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto pb-1">
        {tab("", "All", total_all)}
        {ORDER_STATUSES.filter((x) => counts[x]).map((x) => tab(x, labels[x]!, counts[x]))}
      </div>
      <FilterBar hidden={{ status: sp.status, sort: sp.sort }}>
        <FbItem grow><input name="q" defaultValue={sp.q} placeholder="Search phone, name, order #, tracking…" aria-label="Search" className="field" /></FbItem>
        <FbItem><Select name="city" defaultValue={sp.city ?? ""} aria-label="City" className="field"><option value="">All cities</option>{cities.results.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></FbItem>
        <FbItem><Select name="carrier" defaultValue={sp.carrier ?? ""} aria-label="Carrier" className="field"><option value="">All carriers</option><option value="none">No carrier</option>{carriers.results.map((c) => <option key={c.id} value={c.id}>{c.id}</option>)}</Select></FbItem>
        <FbItem wide><DateRangeField from={sp.from} to={sp.to} /></FbItem>
      </FilterBar>
      <div className="no-scrollbar -mt-1 mb-4 flex items-center gap-2 overflow-x-auto pb-1" aria-label="Date presets">
        <span className="shrink-0 whitespace-nowrap text-xs font-bold uppercase tracking-wider text-muted">Quick range</span>
        {presets.map(([label, f, t]) => { const on = sp.from === f && sp.to === t; return <Link key={label} href={presetHref(f, t)} scroll={false} aria-current={on ? "true" : undefined} className={`whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition ${on ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface hover:bg-sunken"}`}>{label}</Link>; })}
        {(sp.from || sp.to) && <Link href={presetHref()} scroll={false} className="whitespace-nowrap text-xs font-semibold text-muted underline">Clear dates</Link>}
      </div>
      {rows.length === 0 ? (
        <Empty title={filtered ? "No orders match these filters" : "No orders yet"} hint={filtered ? "Try a wider date range or clear a filter." : "Orders placed on the storefront show up here instantly."} action={filtered ? <Link href="/admin/orders" className="btn btn-outline btn-sm">Clear filters</Link> : undefined} />
      ) : (
        <OrdersTable rows={rows} labels={labels} colors={colors} carriers={carriers.results.map((c) => ({ id: c.id, name: c.id }))} bulkCarrier={can(me.role, "orders.fulfil") ? bulkSendAction : undefined} statuses={ORDER_STATUSES.filter((x) => canSetStatus(me.role, x))} canPrint={can(me.role, "orders.fulfil") || can(me.role, "orders.export")} sort={sort} params={sp} />
      )}
      <Pager page={page} pages={Math.max(1, Math.ceil(total / perPage))} base="/admin/orders" params={sp} />
    </>
  );
}
