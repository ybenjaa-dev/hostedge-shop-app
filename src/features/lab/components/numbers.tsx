"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { AdminForm } from "@/features/admin/components/admin-form";
import { Panel, Stat } from "@/features/admin/components/ui";
import { DataTable } from "@/features/settings/components/table";
import { formatMoney, toMajorString, toMinor } from "@/lib/money";
import { decide, totals, unitMath, type Economics } from "../economics";
import { addResultAction, saveItemAction } from "../actions";
import type { LabResult } from "../server";
import { RemoveButton } from "./entries";
import { str, useLabAction } from "./use-lab-action";

const MONEY_FIELDS = [["sellPrice", "Sell price"], ["productCost", "Product cost"], ["shipping", "Delivery fee (per delivered order)"], ["packaging", "Packaging"], ["confirmationFee", "Confirmation fee (per confirmed order)"], ["returnCost", "Return fee (per returned parcel)"]] as const;
const RATE_FIELDS = [["confirmRate", "Expected confirmation %"], ["deliveryRate", "Expected delivery %"]] as const;
const HINT_STYLE = { collect: "border-line bg-sunken", kill: "border-danger bg-danger/10", keep: "border-line bg-brand-soft", scale: "border-ok bg-ok/10" } as const;

export function EconomicsForm({ itemId, economics, currency, canEdit }: { itemId: string; economics: Economics; currency: string; canEdit: boolean }) {
  const [live, setLive] = useState(economics);
  const money = (n: number) => formatMoney(n, currency, "en");
  const m = unitMath(live);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-live="polite">
        <Stat label="Margin per delivery" value={money(m.margin)} sub={`${m.marginPct}% of the price, before ads`} tone={m.margin > 0 ? "ok" : "danger"} />
        <Stat label="Breakeven per lead" value={money(m.breakevenCpl)} sub="Max cost per order form" />
        <Stat label="Breakeven per delivery" value={money(m.breakevenCpa)} sub="Max ad cost per delivered order" />
        <Stat label="Leads delivered" value={`${Math.round(m.deliveredPerLead * 100)}%`} sub="confirmation × delivery" />
      </div>
      {!live.productCost && <p role="status" className="rounded-2xl border border-danger bg-danger/10 p-3 text-sm font-semibold">Product cost is empty, so the margin and breakeven figures above are too optimistic. Fill in your real costs.</p>}
      <Panel title="Unit economics">
        <AdminForm hideSubmit={!canEdit} submitLabel="Save numbers" action={(_p, f) => saveItemAction({ id: itemId, economics: Object.fromEntries([...MONEY_FIELDS, ...RATE_FIELDS].map(([k]) => [k, Number(str(f, k).replace(",", ".")) || 0])) })}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" onInput={(e) => {
            const t = e.target as HTMLInputElement;
            const rate = t.name === "confirmRate" || t.name === "deliveryRate";
            const v = rate ? Math.min(100, Number(t.value) || 0) : toMinor(t.value || "0", currency);
            if (Number.isFinite(v) && v >= 0) setLive((x) => ({ ...x, [t.name]: v }));
          }}>
            {MONEY_FIELDS.map(([k, label]) => <div key={k}><label className="label" htmlFor={`e-${k}`}>{label} ({currency})</label><input id={`e-${k}`} name={k} inputMode="decimal" className="field num" dir="ltr" defaultValue={economics[k] ? toMajorString(economics[k], currency) : ""} placeholder="0" /></div>)}
            {RATE_FIELDS.map(([k, label]) => <div key={k}><label className="label" htmlFor={`e-${k}`}>{label}</label><input id={`e-${k}`} name={k} type="number" min={0} max={100} className="field num" dir="ltr" defaultValue={economics[k]} /></div>)}
          </div>
        </AdminForm>
      </Panel>
    </div>
  );
}

export function Results({ itemId, results, economics, currency, canEdit, today }: { itemId: string; results: LabResult[]; economics: Economics; currency: string; canEdit: boolean; today: string }) {
  const { pending, call } = useLabAction();
  const money = (n: number | null) => (n === null ? "—" : formatMoney(n, currency, "en"));
  const t = totals(results, economics);
  const hint = decide(results, economics);
  const COUNTS = [["leads", "Leads"], ["confirmed", "Confirmed"], ["delivered", "Delivered"], ["returned", "Returned"]] as const;
  return (
    <div className="space-y-4">
      <div className={`rounded-2xl border p-4 ${HINT_STYLE[hint.verdict]}`} role="status"><p className="display text-lg font-extrabold">{hint.title}</p><p className="text-sm">{hint.reason}</p></div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Cost per lead" value={money(t.cpl)} sub={`Breakeven ${money(unitMath(economics).breakevenCpl)}`} />
        <Stat label="Cost per delivery" value={money(t.cpa)} />
        <Stat label="ROAS" value={t.roas === null ? "—" : `${t.roas}×`} sub={`Confirmed ${t.confirmRate ?? "—"}% · delivered ${t.deliveryRate ?? "—"}%`} />
        <Stat label="Profit" value={money(t.profit)} tone={t.profit < 0 ? "danger" : "ok"} sub={`${money(t.revenue)} revenue, ${money(t.spend)} ads`} />
      </div>
      {canEdit && (
        <Panel title="Log results">
          <form className="grid grid-cols-2 gap-3 md:grid-cols-4" onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget, f = new FormData(form);
            const n = (k: string) => Number(str(f, k).replace(",", ".")) || 0;
            call(() => addResultAction({ itemId, date: str(f, "date"), spend: n("spend"), leads: n("leads"), confirmed: n("confirmed"), delivered: n("delivered"), returned: n("returned"), revenue: n("revenue"), note: str(f, "note") }), () => form.reset());
          }}>
            <div><label className="label" htmlFor="r-date">Date</label><input id="r-date" name="date" type="date" required defaultValue={today} className="field" /></div>
            <div><label className="label" htmlFor="r-spend">Ad spend ({currency})</label><input id="r-spend" name="spend" inputMode="decimal" className="field num" dir="ltr" /></div>
            {COUNTS.map(([k, l]) => <div key={k}><label className="label" htmlFor={`r-${k}`}>{l}</label><input id={`r-${k}`} name={k} type="number" min={0} className="field num" dir="ltr" /></div>)}
            <div><label className="label" htmlFor="r-rev">Revenue ({currency})</label><input id="r-rev" name="revenue" inputMode="decimal" className="field num" dir="ltr" /></div>
            <div><label className="label" htmlFor="r-note">Note</label><input id="r-note" name="note" maxLength={500} className="field" /></div>
            <div className="col-span-2 md:col-span-4"><button className="btn btn-primary" disabled={pending}><Plus className="size-4" aria-hidden />Add results</button></div>
          </form>
        </Panel>
      )}
      <DataTable minWidth="46rem" head={["Date", { label: "Spend", end: true }, { label: "Leads", end: true }, { label: "Confirmed", end: true }, { label: "Delivered", end: true }, { label: "Returned", end: true }, { label: "Revenue", end: true }, "Note", ""]}
        empty={!results.length ? <p className="dt-empty">No results yet. Log each day or batch of the test.</p> : undefined}>
        {results.map((r) => (
          <tr key={r.id}>
            <td className="num">{r.date}</td><td className="is-end num">{money(r.spend)}</td><td className="is-end num">{r.leads}</td><td className="is-end num">{r.confirmed}</td><td className="is-end num">{r.delivered}</td><td className="is-end num">{r.returned}</td><td className="is-end num">{money(r.revenue)}</td>
            <td className="text-sm text-muted">{r.note}</td>
            <td>{canEdit && <RemoveButton itemId={itemId} kind="result" entryId={r.id} label={`the results of ${r.date}`} />}</td>
          </tr>
        ))}
      </DataTable>
    </div>
  );
}
