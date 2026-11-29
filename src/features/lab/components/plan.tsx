import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { STATUS_META } from "../constants";
import type { LabListItem } from "../server";

const shift = (month: string, d: number) => { const [y, m] = month.split("-").map(Number) as [number, number]; return new Date(Date.UTC(y, m - 1 + d, 1)).toISOString().slice(0, 7); };

/** One month as a timeline: a bar per product from its start to its decision date. */
export function Plan({ items, month }: { items: LabListItem[]; month: string }) {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const first = `${month}-01`, last = `${month}-${String(days).padStart(2, "0")}`;
  const dated = items.filter((i) => i.startDate || i.endDate).map((i) => ({ i, from: i.startDate ?? i.endDate!, to: i.endDate ?? i.startDate! })).filter((x) => x.from <= last && x.to >= first);
  const undated = items.filter((i) => !i.startDate && !i.endDate && i.status !== "dropped" && i.status !== "winner");
  const dayOf = (d: string) => (d < first ? 1 : d > last ? days : Number(d.slice(8)));
  const title = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <div className="space-y-4">
      <section className="card p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <Link className="btn btn-outline btn-sm" href={`/admin/lab?view=plan&month=${shift(month, -1)}`} aria-label="Previous month"><ChevronLeft className="size-4 rtl:rotate-180" aria-hidden /></Link>
          <h2 className="display text-lg font-extrabold">{title}</h2>
          <Link className="btn btn-outline btn-sm" href={`/admin/lab?view=plan&month=${shift(month, 1)}`} aria-label="Next month"><ChevronRight className="size-4 rtl:rotate-180" aria-hidden /></Link>
        </div>
        {!dated.length ? <p className="py-8 text-center text-sm text-muted">Nothing planned this month. Add start and end dates to a product.</p> : (
          <div className="overflow-x-auto">
            <ul className="min-w-[40rem] space-y-1.5">
              <li aria-hidden className="grid items-center gap-2" style={{ gridTemplateColumns: "11rem 1fr" }}>
                <span />
                <span className="num grid text-center text-[10px] text-muted" style={{ gridTemplateColumns: `repeat(${days}, 1fr)` }}>{Array.from({ length: days }, (_, k) => <span key={k}>{k + 1}</span>)}</span>
              </li>
              {dated.map(({ i, from, to }) => (
                <li key={i.id} className="grid items-center gap-2" style={{ gridTemplateColumns: "11rem 1fr" }}>
                  <Link href={`/admin/lab/${i.id}`} className="truncate text-sm font-semibold hover:underline">{i.name}</Link>
                  <span className="grid h-8 items-center rounded-lg bg-sunken" style={{ gridTemplateColumns: `repeat(${days}, 1fr)` }}>
                    <Link href={`/admin/lab/${i.id}`} aria-label={`${i.name}: ${from} to ${to}, ${STATUS_META[i.status].label}`} title={`${from} → ${to}`}
                      className="h-6 truncate rounded-md px-1.5 text-[11px] font-bold leading-6 text-white" style={{ gridColumn: `${dayOf(from)} / ${dayOf(to) + 1}`, background: STATUS_META[i.status].color }}>{STATUS_META[i.status].label}</Link>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
      {undated.length > 0 && (
        <section className="card p-4">
          <h2 className="display mb-2 text-base font-extrabold">Not scheduled yet</h2>
          <ul className="flex flex-wrap gap-2">{undated.map((i) => <li key={i.id}><Link href={`/admin/lab/${i.id}`} className="btn btn-outline btn-sm">{i.name}</Link></li>)}</ul>
        </section>
      )}
    </div>
  );
}
