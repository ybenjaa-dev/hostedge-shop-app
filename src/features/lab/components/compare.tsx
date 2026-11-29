import Link from "next/link";
import { Empty } from "@/features/admin/components/ui";
import { formatMoney } from "@/lib/money";
import { CRITERIA } from "../score";
import { compareMarkdown, FACT_ROWS, facts, highlights } from "../report";
import type { LabFull } from "../server";
import { CopyText } from "./bits";

export function Compare({ items, choices, currency }: { items: LabFull[]; choices: { id: string; name: string }[]; currency: string }) {
  const money = (n: number | null) => (n === null ? "—" : formatMoney(n, currency, "en"));
  const all = items.map((i) => facts(i, money));
  const markdown = items.length >= 2 ? compareMarkdown(items, money) : "";
  const head = "sticky start-0 z-10 w-40 bg-surface p-3 text-start align-top text-xs font-bold uppercase tracking-wider text-muted";
  const td = "min-w-52 border-s border-line p-3 align-top";
  return (
    <div className="space-y-4">
      <details className="card p-4" open={items.length < 2}>
        <summary className="min-h-8 cursor-pointer font-extrabold">Choose 2 to 5 products ({items.length} chosen)</summary>
        <form method="get" className="mt-3" action="/admin/lab">
          <input type="hidden" name="view" value="compare" />
          <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">{choices.map((c) => <li key={c.id}><label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" name="ids" value={c.id} defaultChecked={items.some((i) => i.id === c.id)} className="size-5 accent-[var(--brand)]" /><span dir="auto">{c.name}</span></label></li>)}</ul>
          <button className="btn btn-primary mt-3">Compare</button>
        </form>
      </details>
      {items.length < 2 ? <Empty title="Pick at least two products" hint="Score, economics, ads, links, notes and results side by side." /> : (
        <>
          <div className="flex justify-end"><CopyText value={markdown} label="Copy as markdown (for AI)" withText /></div>
          <div className="card overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead><tr className="border-b border-line"><th className={head}><span className="sr-only">Fact</span></th>{items.map((i) => <th key={i.id} scope="col" className={`${td} text-start`}><Link href={`/admin/lab/${i.id}`} className="display text-base font-extrabold hover:underline">{i.name}</Link></th>)}</tr></thead>
              <tbody>
                {FACT_ROWS.map(([k, label]) => <tr key={k} className="border-b border-line"><th scope="row" className={head}>{label}</th>{all.map((f, n) => <td key={items[n]!.id} dir="auto" className={`${td} font-semibold`}>{f[k]}</td>)}</tr>)}
                {CRITERIA.map((c) => <tr key={c.id} className="border-b border-line"><th scope="row" className={head}>{c.label}</th>{items.map((i) => { const v = i.scorecard[c.id]; const best = Math.max(...items.map((x) => x.scorecard[c.id]?.score ?? 0)); return <td key={i.id} className={td}><b className={`num ${v && v.score === best ? "text-ok" : ""}`}>{v ? `${v.score}/5` : "—"}</b>{v?.reason && <p dir="auto" className="text-xs text-muted">{v.reason}</p>}</td>; })}</tr>)}
                <tr><th scope="row" className={head}>Note highlights</th>{items.map((i) => <td key={i.id} className={td}>{highlights(i).length ? <ul className="list-disc space-y-1 ps-4">{highlights(i).map((h, n) => <li key={n} dir="auto">{h}</li>)}</ul> : "—"}</td>)}</tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted">Green marks the highest score in a row. Ad strength is a heuristic, not proof of sales.</p>
        </>
      )}
    </div>
  );
}
