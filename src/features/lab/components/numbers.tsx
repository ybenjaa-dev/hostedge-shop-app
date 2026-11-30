"use client";
import { Plus } from "lucide-react";
import { Panel, Stat } from "@/features/admin/components/ui";
import { DataTable } from "@/features/settings/components/table";
import { formatMoney } from "@/lib/money";
import { decide, totals, unitMath, type Economics } from "../economics";
import { addResultAction } from "../actions";
import type { LabResult } from "../server";
import { RemoveButton } from "./entries";
import { str, useLabAction } from "./use-lab-action";
import { DateField } from "@/features/admin/components/date-picker";

const HINT_STYLE = { collect: "border-line bg-sunken", kill: "border-danger bg-danger/10", keep: "border-line bg-brand-soft", scale: "border-ok bg-ok/10" } as const;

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
            <DateField label="Date" name="date" required clearable={false} defaultValue={today} />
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
