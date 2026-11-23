import Link from "next/link";
import { requirePerm } from "@/lib/auth";
import { DateRangeField } from "@/features/admin/components/date-picker";
import { DataTable } from "@/features/settings/components/table";
import { cashSummary } from "@/features/orders/queries";
import { getSettings } from "@/lib/settings";
import { getEnv } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import { nowMs } from "@/features/settings/lib";
import { PageHeader, Panel, Stat, Empty, FilterBar, FbItem, Badge } from "@/features/admin/components/ui";
import { ExportButton } from "@/features/admin/components/export-button";
import { RemitButton } from "@/features/orders/components/remit-button";

export const metadata = { title: "COD cash" };
type Row = { id: string; number: string; name: string; carrier: string | null; total: number; fee: number; at: number };
const DAY = 864e5;

export default async function CashPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; carrier?: string }> }) {
  await requirePerm("cash.manage");
  const sp = await searchParams;
  const s = await getSettings();
  const db = getEnv().DB;
  const c = await cashSummary(sp);
  const cur = s.store.currency;
  const f = (n: number) => formatMoney(n ?? 0, cur, "en");
  const now = nowMs();

  const byCarrier = (await db.prepare(
    `SELECT COALESCE(carrier_id,'—') AS carrier, SUM(CASE WHEN status='delivered' AND remitted=0 THEN total ELSE 0 END) AS pending, SUM(CASE WHEN status='delivered' AND remitted=0 THEN 1 ELSE 0 END) AS pendingCount, SUM(CASE WHEN status IN ('shipped','out_for_delivery','delivery_failed') THEN total ELSE 0 END) AS transit, SUM(CASE WHEN status='delivered' THEN carrier_fee ELSE 0 END) AS fees FROM orders GROUP BY carrier_id HAVING pending > 0 OR transit > 0`,
  ).all<{ carrier: string; pending: number; pendingCount: number; transit: number; fees: number }>()).results;
  const carrier = byCarrier.some((b) => b.carrier === sp.carrier) ? sp.carrier! : "";
  const cw = carrier ? (carrier === "—" ? " AND carrier_id IS NULL" : " AND carrier_id = ?") : "";
  const cArgs = carrier && carrier !== "—" ? [carrier] : [];
  const sel = `SELECT id, number, name, carrier_id AS carrier, total, carrier_fee AS fee, updated_at AS at FROM orders WHERE status = 'delivered'`;
  const pending = (await db.prepare(`${sel} AND remitted = 0${cw} ORDER BY updated_at ASC LIMIT 100`).bind(...cArgs).all<Row>()).results;
  const recent = (await db.prepare(`${sel} AND remitted = 1${cw} ORDER BY updated_at DESC LIMIT 15`).bind(...cArgs).all<Row>()).results;
  const pendingTotal = pending.reduce((a, p) => a + p.total, 0);
  const oldest = pending[0] ? Math.floor((now - pending[0].at) / DAY) : 0;
  const q = (o: Record<string, string>) => `/admin/cash?${new URLSearchParams({ ...(sp.from ? { from: sp.from } : {}), ...(sp.to ? { to: sp.to } : {}), ...o })}`;
  const exp = (scope: "pending" | "remitted") => `/admin/cash/export?${new URLSearchParams({ scope, ...(carrier ? { carrier } : {}) })}`;
  const collectedPct = c.expected ? Math.min(100, Math.round(((c.collected ?? 0) / c.expected) * 100)) : 0;

  return (
    <div className="space-y-5">
      <PageHeader title="COD cash tracking" sub="Expected vs collected vs pending remittance from carriers" actions={<ExportButton href={exp("pending")} noun="pending order" />} />
      <FilterBar actions={<><button className="btn btn-primary">Apply</button>{(sp.from || sp.to) && <Link href={carrier ? `/admin/cash?${new URLSearchParams({ carrier })}` : "/admin/cash"} className="btn btn-ghost">Clear</Link>}</>} hidden={{ carrier: carrier || undefined }}>
        <FbItem wide><DateRangeField from={sp.from} to={sp.to} label="Date range (orders created)" /></FbItem>
      </FilterBar>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Expected cash" value={<bdi dir="ltr">{f(c.expected!)}</bdi>} sub="confirmed → delivered" />
        <Stat label="Collected" value={<bdi dir="ltr">{f(c.collected!)}</bdi>} tone="ok" sub={`${c.deliveredCount} delivered · ${collectedPct}% of expected`} />
        <Stat label="In transit" value={<bdi dir="ltr">{f(c.inTransit!)}</bdi>} />
        <Stat label="Pending remittance" value={<bdi dir="ltr">{f(c.pendingRemit!)}</bdi>} tone={c.pendingRemit ? "danger" : undefined} sub="delivered, carrier still holds the cash" />
        <Stat label="Remitted" value={<bdi dir="ltr">{f(c.remitted!)}</bdi>} tone="ok" />
        <Stat label="Carrier fees" value={<bdi dir="ltr">{f(c.carrierFees!)}</bdi>} />
        <Stat label="Net (collected − fees)" value={<bdi dir="ltr">{f(c.collected! - c.carrierFees!)}</bdi>} tone="ok" />
        <Stat label="Returned value" value={<bdi dir="ltr">{f(c.returnedValue!)}</bdi>} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="space-y-5">
          <Panel title={carrier ? `Awaiting remittance · ${carrier}` : "Awaiting remittance"} actions={<RemitButton ids={pending.map((p) => p.id)} remitted label={carrier ? `Mark ${carrier} as remitted` : "Mark all as remitted"} />}>
            {pending.length === 0 ? <Empty title="Nothing pending" hint="Delivered orders appear here until you mark the carrier payout as received." /> : (
              <div className="space-y-3">
                <p className="text-sm text-muted">
                  <b className="num text-ink">{pending.length}</b> order{pending.length === 1 ? "" : "s"} · <b className="num text-ink" dir="ltr">{f(pendingTotal)}</b> to receive{oldest > 0 && <> · oldest waiting <b className={oldest > 7 ? "text-danger" : "text-ink"}>{oldest} day{oldest === 1 ? "" : "s"}</b></>}. Oldest first{pending.length === 100 ? " (first 100 shown)" : ""}.
                </p>
                <DataTable minWidth="34rem" head={["Order", "Carrier", { label: "Waiting", end: true }, { label: "Cash", end: true }, { label: "Fee", end: true }]}>
                  {pending.map((p) => {
                    const d = Math.floor((now - p.at) / DAY);
                    return <tr key={p.id}><td><Link className="num font-bold text-brand hover:underline" href={`/admin/orders/${p.id}`}>#{p.number}</Link> <span className="text-muted">{p.name}</span></td><td className="capitalize">{p.carrier ?? "—"}</td><td className="is-end">{d > 7 ? <Badge color="#dc2626">{d} d</Badge> : <span className="num text-muted">{d} d</span>}</td><td dir="ltr" className="num is-end font-bold">{f(p.total)}</td><td dir="ltr" className="num is-end text-muted">{f(p.fee)}</td></tr>;
                  })}
                </DataTable>
              </div>
            )}
          </Panel>
          <Panel title="Recently remitted" actions={recent.length ? <ExportButton href={exp("remitted")} noun="remitted order" /> : undefined}>
            {recent.length === 0 ? <p className="text-sm text-muted">No remitted orders yet.</p> : (
              <DataTable minWidth="30rem" head={["Order", "Carrier", { label: "Remitted", end: true }, { label: "Cash", end: true }]}>
                {recent.map((p) => <tr key={p.id}><td><Link className="num font-bold text-brand hover:underline" href={`/admin/orders/${p.id}`}>#{p.number}</Link> <span className="text-muted">{p.name}</span></td><td className="capitalize">{p.carrier ?? "—"}</td><td className="is-end text-sm text-muted">{new Date(p.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</td><td dir="ltr" className="num is-end font-bold">{f(p.total)}</td></tr>)}
              </DataTable>
            )}
          </Panel>
        </div>

        <Panel title="By carrier" actions={carrier ? <Link href={q({})} className="btn btn-ghost btn-sm">Show all</Link> : undefined}>
          {byCarrier.length === 0 ? <p className="text-sm text-muted">No cash with carriers.</p> : (
            <ul className="space-y-2">{byCarrier.map((b) => (
              <li key={b.carrier}>
                <Link href={q({ carrier: b.carrier })} aria-current={carrier === b.carrier ? "true" : undefined} className={`block rounded-xl border p-3 text-sm transition hover:border-ink/40 ${carrier === b.carrier ? "border-brand bg-brand-soft" : "border-line bg-surface"}`}>
                  <span className="flex items-center justify-between gap-2"><b className="capitalize">{b.carrier}</b><span className="num font-bold" dir="ltr">{f(b.pending)}</span></span>
                  <span className="num mt-1 block text-xs text-muted">{b.pendingCount} to remit · transit <bdi dir="ltr">{f(b.transit)}</bdi> · fees <bdi dir="ltr">{f(b.fees)}</bdi></span>
                </Link>
              </li>
            ))}</ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
