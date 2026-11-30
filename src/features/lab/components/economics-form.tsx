"use client";
import { useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from "react";
import { CheckCircle2, AlertTriangle, XCircle, CircleHelp, Minus, Plus, Trash2, Wand2 } from "lucide-react";
import { AdminForm } from "@/features/admin/components/admin-form";
import { Panel, Stat } from "@/features/admin/components/ui";
import { DataTable } from "@/features/settings/components/table";
import { formatMoney, toMajorString, toMinor } from "@/lib/money";
import { BASIS_LABEL, COST_BASES, VERDICT_RULES, funnel, leadsForProfit, planVerdict, priceWhatIf, requirements, scenarios, unitMath, TYPICAL_MA, type CostBasis, type Economics, type Verdict } from "../economics";
import { saveItemAction } from "../actions";

type Key = Exclude<keyof Economics, "otherCosts">;
type Row = { name: string; amount: string; basis: CostBasis };
type MoneyKey = Exclude<Key, "confirmRate" | "deliveryRate">;
type Draft = Record<Key, string>;

const GROUPS: { title: string; fields: [MoneyKey, string, string][] }[] = [
  { title: "Price and product", fields: [["sellPrice", "Sell price", "What the customer pays at the door."], ["productCost", "Product cost", "Per unit, landed: purchase, import and transport."]] },
  { title: "Per order costs", fields: [["shipping", "Delivery fee", "Paid on each delivered parcel."], ["packaging", "Packaging", "Paid on each confirmed parcel."], ["confirmationFee", "Confirmation fee", "Paid on each confirmed order."], ["returnCost", "Return fee", "Paid on each returned parcel."]] },
];
const AD_FIELD: [MoneyKey, string, string] = ["cpl", "Ad cost per lead", "Ad spend divided by order forms received."];
const RATES = [["confirmRate", "Confirmation rate", "Leads who confirm on the phone."], ["deliveryRate", "Delivery rate", "Confirmed parcels that get paid."]] as const;
const TONE: Record<Verdict["tone"], { box: string; Icon: typeof CheckCircle2 }> = {
  empty: { box: "border-line bg-sunken", Icon: CircleHelp }, bad: { box: "border-danger bg-danger/10", Icon: XCircle },
  warn: { box: "border-line bg-sunken", Icon: AlertTriangle }, ok: { box: "border-ok bg-ok/10", Icon: CheckCircle2 },
};

/** The viewer's preferred lead count, kept in this browser only. */
const LEADS_KEY = "lab.economics.leads";
const listeners = new Set<() => void>();
let memory = "100";
const readLeads = () => { try { return localStorage.getItem(LEADS_KEY) ?? memory; } catch { return memory; } };
const writeLeads = (v: string) => { memory = v; try { localStorage.setItem(LEADS_KEY, v); } catch { /* private mode: keep it for this page */ } listeners.forEach((l) => l()); };
const watchLeads = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

const num = (s: string) => { const n = Number(s.replace(",", ".")); return Number.isFinite(n) && n > 0 ? n : 0; };

export function EconomicsForm({ itemId, economics, currency, canEdit }: { itemId: string; economics: Economics; currency: string; canEdit: boolean }) {
  const isRate = (k: Key) => k === "confirmRate" || k === "deliveryRate";
  const text = (n: number) => (n ? toMajorString(n, currency) : "");
  const [draft, setDraft] = useState<Draft>(() => ({
    sellPrice: text(economics.sellPrice), productCost: text(economics.productCost), shipping: text(economics.shipping), packaging: text(economics.packaging),
    confirmationFee: text(economics.confirmationFee), returnCost: text(economics.returnCost), cpl: text(economics.cpl),
    confirmRate: String(economics.confirmRate), deliveryRate: String(economics.deliveryRate),
  }));
  const [rows, setRows] = useState<Row[]>(() => economics.otherCosts.map((c) => ({ name: c.name, amount: text(c.amount), basis: c.basis })));
  const [by, setBy] = useState<"leads" | "budget">("leads");
  const savedLeads = useSyncExternalStore(watchLeads, readLeads, () => "100");
  const [budget, setBudget] = useState("1000");
  const volume = by === "leads" ? savedLeads : budget;
  const setVolume = (v: string) => (by === "leads" ? writeLeads(v.slice(0, 7)) : setBudget(v));
  const [target, setTarget] = useState("");
  const pulse = useRef<HTMLSpanElement>(null);
  const money = (n: number) => formatMoney(Math.round(n), currency, "en");
  const minor = (s: string) => toMinor(String(num(s)), currency);
  const e: Economics = {
    sellPrice: minor(draft.sellPrice), productCost: minor(draft.productCost), shipping: minor(draft.shipping), packaging: minor(draft.packaging),
    confirmationFee: minor(draft.confirmationFee), returnCost: minor(draft.returnCost), cpl: minor(draft.cpl),
    confirmRate: Math.min(100, num(draft.confirmRate)), deliveryRate: Math.min(100, num(draft.deliveryRate)),
    otherCosts: rows.map((r) => ({ name: r.name.trim(), amount: minor(r.amount), basis: r.basis })),
  };
  const m = unitMath(e);
  const ready = e.sellPrice > 0;
  const verdict = planVerdict(e);
  const need = requirements(e);
  const leads = by === "leads" ? Math.floor(num(volume)) : e.cpl ? Math.floor(minor(volume) / e.cpl) : 0;
  const f = funnel(e, leads);
  const shown = leads || 100;
  const ref = funnel(e, shown);
  const goal = num(target) ? leadsForProfit(e, minor(target)) : null;
  const { box, Icon } = TONE[verdict.tone];

  const set = (k: Key, v: string) => setDraft((d) => ({ ...d, [k]: v }));
  // changes made by buttons don't fire a native input event, so raise one for the form's unsaved indicator
  const touched = () => pulse.current?.dispatchEvent(new Event("input", { bubbles: true }));
  const nudge = (k: Key, by: number) => { set(k, String(Math.min(100, Math.max(0, num(draft[k]) + by)))); touched(); };
  const row = (i: number, patch: Partial<Row>) => setRows((all) => all.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const fillTypical = () => {
    setDraft((d) => {
      const next = { ...d };
      for (const [k, v] of Object.entries(TYPICAL_MA) as [Key, number][]) if (!num(next[k])) next[k] = String(v);
      return next;
    });
    touched();
  };
  // inputs that only drive the preview must not mark the numbers as unsaved
  const preview = { form: "", dir: "ltr" as const, inputMode: "decimal" as const, onInput: (ev: FormEvent) => ev.stopPropagation(), onKeyDown: (ev: KeyboardEvent) => { if (ev.key === "Enter") ev.preventDefault(); } };
  const suffix = (t: string) => <span className="pointer-events-none absolute inset-y-0 end-3 grid place-items-center text-sm font-bold text-muted" aria-hidden>{t}</span>;
  const moneyField = ([k, label, help]: [MoneyKey, string, string]) => (
    <div key={k}>
      <label className="label" htmlFor={`e-${k}`}>{label}</label>
      <div className="relative">
        <input id={`e-${k}`} inputMode="decimal" dir="ltr" className="field num !pe-16" placeholder="0" disabled={!canEdit} value={draft[k]} onChange={(ev) => set(k, ev.target.value)} aria-describedby={`h-${k}`} />
        {suffix(currency)}
      </div>
      <p id={`h-${k}`} className="mt-1 text-xs text-muted">{help}</p>
    </div>
  );

  // where one delivered order's price goes, with its share of returns and ads
  const per = (n: number) => (ref.delivered ? n / ref.delivered : 0);
  const parts = [["Product", per(ref.product)], ["Delivery", per(ref.delivery)], ["Packaging", per(ref.packaging)], ["Confirmation", per(ref.confirmation)], ["Returns", per(ref.returns)], ["Ads", per(ref.ads)], ["Other costs", per(ref.other)]] as const;
  const profitPer = per(ref.profit);
  const scale = Math.max(e.sellPrice, parts.reduce((s, [, v]) => s + v, 0), 1);

  return (
    <AdminForm sticky hideSubmit={!canEdit} submitLabel="Save numbers" action={() => saveItemAction({ id: itemId, economics: { ...Object.fromEntries((Object.keys(draft) as Key[]).map((k) => [k, isRate(k) ? e[k] : num(draft[k])])), otherCosts: rows.map((r) => ({ name: r.name.trim(), amount: num(r.amount), basis: r.basis })) } })}>
      <span ref={pulse} hidden />
      <div className={`rounded-2xl border p-4 ${box}`}>
        <div className="flex items-start gap-3" role="status">
          <Icon className="mt-0.5 size-7 shrink-0" aria-hidden />
          <div className="min-w-0"><p className="display text-2xl font-extrabold">{verdict.title}</p>{verdict.reasons.map((r) => <p key={r} className="text-sm">{r}</p>)}</div>
        </div>
        {verdict.tone !== "empty" && (
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
            {([["Max ad cost per lead", need.maxCpl ? `${money(need.maxCpl)} (aim under ${money(need.comfortableCpl)})` : "No ad cost works"],
              ["Lowest sell price that breaks even", need.minPrice === null ? "—" : money(need.minPrice)],
              ["Lowest delivery rate that breaks even", need.minDeliveryRate === null ? "Not reachable" : `${need.minDeliveryRate}%`]] as const).map(([k, v]) => (
              <div key={k} className="rounded-xl border border-line bg-surface px-3 py-2"><dt className="text-muted">{k}</dt><dd className="num font-extrabold">{v}</dd></div>
            ))}
          </dl>
        )}
        <details className="mt-2 text-xs text-muted"><summary className="cursor-pointer font-bold">How the verdict is decided</summary><ul className="mt-1 list-disc ps-4">{VERDICT_RULES.map((r) => <li key={r}>{r}</li>)}</ul></details>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Profit per delivered order" value={ready ? money(profitPer) : "—"} sub={e.cpl ? "after returns, ads and other costs" : "after returns, no ad cost entered"} tone={profitPer < 0 ? "danger" : "ok"} />
        <Stat label="Margin per delivery" value={ready ? money(m.margin) : "—"} sub={`${m.marginPct}% of the price`} tone={m.margin < 0 ? "danger" : "ok"} />
        <Stat label="Breakeven per lead" value={ready ? money(m.breakevenCpl) : "—"} sub="Max cost per order form" />
        <Stat label="Breakeven per delivery" value={ready ? money(m.breakevenCpa) : "—"} sub="Max ad cost per delivered order" />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Panel title="Your numbers" actions={canEdit && currency === "MAD" ? <button type="button" className="btn btn-outline btn-sm" onClick={fillTypical} title="Fills empty fields only"><Wand2 className="size-4" aria-hidden />Typical Morocco values</button> : undefined}>
            <div className="space-y-5">
              {GROUPS.map((g) => (
                <fieldset key={g.title}>
                  <legend className="mb-2 text-sm font-extrabold">{g.title}</legend>
                  <div className="grid gap-3 sm:grid-cols-2">{g.fields.map(moneyField)}</div>
                </fieldset>
              ))}
              <fieldset>
                <legend className="mb-2 text-sm font-extrabold">Advertising</legend>
                {moneyField(AD_FIELD)}
              </fieldset>
              <fieldset>
                <legend className="mb-2 text-sm font-extrabold">Other costs</legend>
                <p className="mb-2 text-xs text-muted">Anything else: samples, creative production, import duties, platform or cash collection fees.</p>
                <ul className="space-y-3">
                  {rows.map((r, i) => (
                    <li key={i} className="space-y-2 rounded-xl border border-line p-3">
                      <div className="grid grid-cols-[minmax(0,1fr)_8rem_auto] items-center gap-2 max-sm:grid-cols-[minmax(0,1fr)_auto]">
                        <input className="field max-sm:col-span-2" aria-label={`Other cost ${i + 1} name`} placeholder="Name" maxLength={60} disabled={!canEdit} value={r.name} onChange={(ev) => row(i, { name: ev.target.value })} />
                        <div className="relative"><input className="field num !pe-14" dir="ltr" inputMode="decimal" aria-label={`Other cost ${i + 1} amount`} placeholder="0" disabled={!canEdit} value={r.amount} onChange={(ev) => row(i, { amount: ev.target.value })} />{suffix(currency)}</div>
                        {canEdit && <button type="button" className="btn btn-ghost !size-11 !p-0 text-danger" aria-label={`Remove other cost ${i + 1}`} onClick={() => { setRows((all) => all.filter((_, j) => j !== i)); touched(); }}><Trash2 className="size-4" aria-hidden /></button>}
                      </div>
                      <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Other cost ${i + 1} charged`}>
                        {COST_BASES.map((b) => <button key={b} type="button" aria-pressed={r.basis === b} disabled={!canEdit} className={`btn btn-sm ${r.basis === b ? "btn-primary" : "btn-outline"}`} onClick={() => { row(i, { basis: b }); touched(); }}>{BASIS_LABEL[b]}</button>)}
                      </div>
                    </li>
                  ))}
                </ul>
                {canEdit && rows.length < 20 && <button type="button" className="btn btn-outline btn-sm mt-2" onClick={() => { setRows((all) => [...all, { name: "", amount: "", basis: "fixed" }]); touched(); }}><Plus className="size-4" aria-hidden />Add a cost</button>}
              </fieldset>
              <fieldset className="space-y-4">
                <legend className="mb-2 text-sm font-extrabold">Rates</legend>
                {RATES.map(([k, label, help]) => (
                  <div key={k}>
                    <label className="label" htmlFor={`e-${k}`}>{label}</label>
                    <div className="flex items-center gap-2">
                      <button type="button" className="btn btn-outline !size-11 shrink-0 !p-0" aria-label={`${label}: 1 less`} disabled={!canEdit} onClick={() => nudge(k, -1)}><Minus className="size-4" aria-hidden /></button>
                      <input type="range" min={0} max={100} step={1} className="min-w-0 flex-1 accent-[var(--brand)]" aria-label={`${label} slider`} disabled={!canEdit} value={e[k]} onChange={(ev) => set(k, ev.target.value)} />
                      <button type="button" className="btn btn-outline !size-11 shrink-0 !p-0" aria-label={`${label}: 1 more`} disabled={!canEdit} onClick={() => nudge(k, 1)}><Plus className="size-4" aria-hidden /></button>
                      <div className="relative w-24 shrink-0">
                        <input id={`e-${k}`} inputMode="numeric" dir="ltr" className="field num !pe-8" disabled={!canEdit} value={draft[k]} onChange={(ev) => set(k, ev.target.value)} />
                        <span className="pointer-events-none absolute inset-y-0 end-3 grid place-items-center text-sm font-bold text-muted" aria-hidden>%</span>
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-muted">{help}</p>
                  </div>
                ))}
              </fieldset>
            </div>
          </Panel>
        </div>

        <div className="space-y-5">
          {!ready ? <Panel title="Results"><p className="text-sm text-muted">Enter a sell price to see where the money goes.</p></Panel> : <>
            <Panel title="What you earn">
              <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="Enter volume as">
                {(["leads", "budget"] as const).map((v) => <button key={v} type="button" aria-pressed={by === v} className={`btn btn-sm ${by === v ? "btn-primary" : "btn-outline"}`} onClick={() => { setBy(v); }}>{v === "leads" ? "By leads" : "By ad budget"}</button>)}
                {(by === "leads" ? ["100", "500", "1000"] : ["500", "1000", "5000"]).map((v) => <button key={v} type="button" aria-pressed={volume === v} className={`btn btn-sm ${volume === v ? "btn-outline !border-brand text-brand" : "btn-ghost"}`} onClick={() => setVolume(v)}>{v}</button>)}
              </div>
              <label className="label" htmlFor="e-volume">{by === "leads" ? "Number of leads" : "Ad budget"}</label>
              <div className="relative"><input id="e-volume" className="field num !pe-16" {...preview} value={volume} onChange={(ev) => setVolume(ev.target.value)} />{suffix(by === "leads" ? "leads" : currency)}</div>
              {by === "budget" && <p className="mt-1 text-xs text-muted">{e.cpl ? `${leads} leads at ${money(e.cpl)} each` : "Enter an ad cost per lead first."}</p>}
              <p className="mt-3 rounded-xl border border-line bg-sunken px-3 py-2" role="status"><span className="text-sm text-muted">Net profit from {leads} leads</span><span className={`num block text-3xl font-extrabold ${f.profit < 0 ? "text-danger" : "text-ok"}`}>{money(f.profit)}</span></p>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
                {([["Confirmed", String(Math.round(f.confirmed))], ["Delivered", String(Math.round(f.delivered))], ["Returned", String(Math.round(f.returned))], ["ROAS", f.roas === null ? "—" : `${f.roas}×`]] as const).map(([k, v]) => (
                  <div key={k}><dt className="text-muted">{k}</dt><dd className="num text-lg font-extrabold">{v}</dd></div>
                ))}
              </dl>
              <dl className="mt-3 divide-y divide-line text-sm">
                {([["Revenue", f.revenue], ["Product", -f.product], ["Delivery", -f.delivery], ["Packaging", -f.packaging], ["Confirmation", -f.confirmation], ["Returns", -f.returns], ["Ad spend", -f.ads], ...f.others.map((o) => [o.name, -o.total] as const)] as const).map(([k, v], i) => (
                  <div key={i} className="flex justify-between gap-3 py-1"><dt className="min-w-0 truncate">{k}</dt><dd className="num font-semibold">{money(v)}</dd></div>
                ))}
              </dl>
              <div className="mt-4 border-t border-line pt-3">
                <label className="label" htmlFor="e-target">I want to earn</label>
                <div className="relative"><input id="e-target" className="field num !pe-16" {...preview} placeholder="e.g. 10000" value={target} onChange={(ev) => setTarget(ev.target.value)} />{suffix(currency)}</div>
                {num(target) > 0 && <p className="mt-1 text-sm font-semibold" role="status">{goal ? `You need about ${goal.leads} leads${goal.budget ? ` and ${money(goal.budget)} of ads` : ""}.` : "With these numbers no amount of leads gets there."}</p>}
              </div>
            </Panel>
            <Panel title="Where each delivered order goes">
              <ul className="space-y-2 text-sm">
                {([["Customer pays", e.sellPrice, "bg-ink/60"], ...parts.map(([k, v]) => [k, v, "bg-ink/25"] as const), ["Profit", profitPer, profitPer < 0 ? "bg-danger" : "bg-ok"]] as const).map(([label, v, color]) => (
                  <li key={label} className="grid grid-cols-[7.5rem_minmax(0,1fr)_6.5rem] items-center gap-2">
                    <span className={label === "Profit" || label === "Customer pays" ? "font-extrabold" : ""}>{label}</span>
                    <span className="h-3 overflow-hidden rounded bg-sunken" aria-hidden><span className={`block h-full ${color}`} style={{ width: `${Math.min(100, (Math.abs(v) / scale) * 100)}%` }} /></span>
                    <span className="num text-end font-semibold">{money(v)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          </>}
        </div>
      </div>

      {ready && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Panel title={`If the rates change (${shown} leads)`}>
            <DataTable minWidth="30rem" head={["Case", { label: "Confirm", end: true }, { label: "Delivery", end: true }, { label: "Breakeven / lead", end: true }, { label: `Profit / ${shown} leads`, end: true }]}>
              {scenarios(e, e.cpl, shown).map((s) => (
                <tr key={s.id} className={s.id === "expected" ? "font-extrabold" : ""}>
                  <td>{s.label}</td><td className="is-end num">{s.confirmRate}%</td><td className="is-end num">{s.deliveryRate}%</td><td className="is-end num">{money(s.math.breakevenCpl)}</td>
                  <td className={`is-end num ${s.funnel.profit < 0 ? "text-danger" : ""}`}>{money(s.funnel.profit)}</td>
                </tr>
              ))}
            </DataTable>
          </Panel>
          <Panel title={`If you change the price (${shown} leads)`}>
            <DataTable minWidth="30rem" head={["Sell price", { label: "Margin", end: true }, { label: "Breakeven / lead", end: true }, { label: `Profit / ${shown} leads`, end: true }]}>
              {priceWhatIf(e, toMinor("1", currency), e.cpl, shown).map((p) => (
                <tr key={p.pct} className={p.pct === 0 ? "font-extrabold" : ""}>
                  <td className="num">{money(p.sellPrice)}{p.pct !== 0 && <span className="ms-1 text-xs text-muted">{p.pct > 0 ? "+" : ""}{p.pct}%</span>}</td>
                  <td className="is-end num">{money(p.math.margin)}</td><td className="is-end num">{money(p.math.breakevenCpl)}</td>
                  <td className={`is-end num ${p.profit < 0 ? "text-danger" : ""}`}>{money(p.profit)}</td>
                </tr>
              ))}
            </DataTable>
            <p className="mt-2 text-xs text-muted">Assumes the same rates at every price. In reality a higher price usually lowers them.</p>
          </Panel>
        </div>
      )}
    </AdminForm>
  );
}
