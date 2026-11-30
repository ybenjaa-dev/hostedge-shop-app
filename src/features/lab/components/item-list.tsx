"use client";
import { useState } from "react";
import Link from "next/link";
import { Archive, ArchiveRestore, CalendarDays, Columns2, ImageIcon, Trash2 } from "lucide-react";
import { useConfirm } from "@/components/confirm";
import { Badge } from "@/features/admin/components/ui";
import { DataTable } from "@/features/settings/components/table";
import { fileUrl } from "@/lib/storage";
import { LAB_STATUSES, PRIORITIES, STATUS_META, type LabStatus } from "../constants";
import { saveItemAction } from "../actions";
import { bulkItemsAction } from "../research-actions";
import type { Strength } from "../ads";
import { RemoteImage, ScoreBadge, StrengthBadge } from "./bits";
import { useLabAction } from "./use-lab-action";
import { Select } from "@/components/ui/select";

export type ItemCard = {
  id: string; name: string; niche: string; status: LabStatus; priority: number; cover: string | null; adImage: string; dates: string; spend: string | null; leads: number; cpl: string;
  breakeven: string; margin: string; progress: string; links: number; ads: number; notes: number; score: number | null; strength: Strength; advice: string;
};

const Thumb = ({ c, size }: { c: ItemCard; size: string }) => (
  <span className={`relative grid shrink-0 place-items-center overflow-hidden rounded-lg bg-sunken ${size}`}>
    <ImageIcon className="size-5 text-muted" aria-hidden />
    {c.cover ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={fileUrl(c.cover, "thumb")} alt="" className="absolute inset-0 size-full object-cover" /> : <RemoteImage src={c.adImage} alt="" className="absolute inset-0 size-full object-cover" />}
  </span>
);
const counts = (c: ItemCard) => `${c.links} link${c.links === 1 ? "" : "s"} · ${c.ads} ad${c.ads === 1 ? "" : "s"} · ${c.notes} note${c.notes === 1 ? "" : "s"}`;

/** Board or table, with selection and bulk actions. Cards move by dragging or with their Stage menu. */
export function ItemList({ cards, view, canEdit, archived }: { cards: ItemCard[]; view: "board" | "table"; canEdit: boolean; archived: boolean }) {
  const { pending, call } = useLabAction();
  const confirm = useConfirm();
  const [over, setOver] = useState<LabStatus | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const selected = picked.filter((id) => cards.some((c) => c.id === id));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const move = (id: string, status: LabStatus) => { if (cards.find((c) => c.id === id)?.status !== status) call(() => saveItemAction({ id, status })); };
  const bulk = (op: string, extra: Record<string, string> = {}) => call(() => bulkItemsAction({ ids: selected, op, ...extra }), () => setPicked([]));
  const check = (c: ItemCard) => <input type="checkbox" className="size-5 shrink-0 accent-[var(--brand)]" checked={selected.includes(c.id)} onChange={() => toggle(c.id)} aria-label={`Select ${c.name}`} />;

  const bar = selected.length > 0 && (
    <div role="region" aria-label="Bulk actions" className="card sticky top-16 z-20 mb-3 flex flex-wrap items-center gap-2 p-2.5 shadow-lg">
      <b className="num px-1 text-sm">{selected.length} selected</b>
      {selected.length >= 2 && selected.length <= 5 && <Link className="btn btn-primary btn-sm" href={`/admin/lab?view=compare&ids=${selected.join(",")}`}><Columns2 className="size-4" aria-hidden />Compare</Link>}
      {canEdit && <>
        <Select aria-label="Move to stage" className="field !min-h-9 !w-auto !py-1 text-sm" value="" disabled={pending} onChange={(e) => bulk("status", { status: e.target.value })}><option value="" disabled>Move to…</option>{LAB_STATUSES.map((s) => <option key={s} value={s} data-color={STATUS_META[s].color}>{STATUS_META[s].label}</option>)}</Select>
        <Select aria-label="Set priority" className="field !min-h-9 !w-auto !py-1 text-sm" value="" disabled={pending} onChange={(e) => bulk("priority", { priority: e.target.value })}><option value="" disabled>Priority…</option>{PRIORITIES.map((p) => <option key={p.value} value={p.value} data-color={p.color}>{p.label}</option>)}</Select>
        <button type="button" className="btn btn-outline btn-sm" disabled={pending} onClick={() => bulk(archived ? "restore" : "archive")}>{archived ? <ArchiveRestore className="size-4" aria-hidden /> : <Archive className="size-4" aria-hidden />}{archived ? "Restore" : "Archive"}</button>
        <button type="button" className="btn btn-ghost btn-sm text-danger" disabled={pending} onClick={async () => { if (await confirm({ message: `Delete ${selected.length} product(s) with everything in them? This cannot be undone.`, confirmLabel: "Delete", danger: true })) bulk("delete"); }}><Trash2 className="size-4" aria-hidden />Delete</button>
      </>}
      <button type="button" className="btn btn-ghost btn-sm ms-auto" onClick={() => setPicked([])}>Clear</button>
    </div>
  );

  if (view === "table") {
    const all = cards.length > 0 && selected.length === cards.length;
    return (
      <>
        {bar}
        <label className="mb-2 flex min-h-10 items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-5 accent-[var(--brand)]" checked={all} onChange={() => setPicked(all ? [] : cards.map((c) => c.id))} />Select all</label>
        <DataTable minWidth="68rem" head={["", "Product", "Stage", "Score", "Ad signal", { label: "Margin", end: true }, { label: "Breakeven CPL", end: true }, { label: "Spend", end: true }, { label: "CPL", end: true }, "Advice"]}
          empty={!cards.length ? <p className="dt-empty">No product matches these filters.</p> : undefined}>
          {cards.map((c) => (
            <tr key={c.id}>
              <td>{check(c)}</td>
              <td><Link href={`/admin/lab/${c.id}`} className="flex items-center gap-2.5"><Thumb c={c} size="size-11" /><span className="min-w-0"><span dir="auto" className="block font-bold hover:underline">{c.name}</span><span dir="auto" className="block text-xs text-muted">{[c.niche, counts(c)].filter(Boolean).join(" · ")}</span></span></Link></td>
              <td><Badge color={STATUS_META[c.status].color}>{STATUS_META[c.status].label}</Badge></td>
              <td><ScoreBadge score={c.score} /></td>
              <td>{c.ads ? <StrengthBadge strength={c.strength} /> : <span className="text-muted">—</span>}</td>
              <td className="is-end num">{c.margin}</td><td className="is-end num">{c.breakeven}</td><td className="is-end num">{c.spend ?? "—"}</td><td className="is-end num">{c.cpl}</td>
              <td className="text-sm font-semibold">{c.advice}</td>
            </tr>
          ))}
        </DataTable>
      </>
    );
  }
  return (
    <>
      {bar}
      <div className="relative flex snap-x gap-3 overflow-x-auto pb-3" aria-busy={pending}>
        {LAB_STATUSES.map((s) => {
          const list = cards.filter((c) => c.status === s);
          return (
            <section key={s} aria-label={STATUS_META[s].label}
              onDragOver={canEdit ? (e) => { e.preventDefault(); setOver(s); } : undefined}
              onDragLeave={() => setOver((o) => (o === s ? null : o))}
              onDrop={canEdit ? (e) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData("text/plain"); if (id) move(id, s); } : undefined}
              className={`w-[18rem] shrink-0 snap-start rounded-2xl border bg-sunken p-2 transition ${over === s ? "border-brand" : "border-line"}`}>
              <h2 className="flex items-center gap-2 px-2 py-1.5 text-sm font-extrabold"><span className="size-2.5 rounded-full" style={{ background: STATUS_META[s].color }} />{STATUS_META[s].label}<span className="num ms-auto text-xs text-muted">{list.length}</span></h2>
              <ul className="space-y-2">
                {list.map((c) => (
                  <li key={c.id} draggable={canEdit} onDragStart={(e) => e.dataTransfer.setData("text/plain", c.id)} className={`card p-2.5 ${selected.includes(c.id) ? "!border-brand" : ""} ${canEdit ? "cursor-grab active:cursor-grabbing" : ""}`}>
                    <div className="flex gap-2.5">
                      <Link href={`/admin/lab/${c.id}`} className="flex min-w-0 flex-1 gap-2.5">
                        <Thumb c={c} size="size-14" />
                        <span className="min-w-0">
                          <span dir="auto" className="line-clamp-2 text-sm font-bold">{c.name}</span>
                          <span className="block truncate text-xs text-muted">{c.niche || "No niche"}{c.priority === 1 && <b className="ms-1.5 text-danger">High</b>}</span>
                        </span>
                      </Link>
                      {check(c)}
                    </div>
                    <p className="mt-2 flex flex-wrap items-center gap-1.5"><ScoreBadge score={c.score} />{c.ads > 0 && <StrengthBadge strength={c.strength} />}</p>
                    <dl className="num mt-2 grid grid-cols-2 gap-x-2 text-xs"><div className="flex justify-between gap-1"><dt className="text-muted">Margin</dt><dd className="font-bold">{c.margin}</dd></div><div className="flex justify-between gap-1"><dt className="text-muted">Max CPL</dt><dd className="font-bold">{c.breakeven}</dd></div></dl>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                      <bdi dir="ltr" className="num">{counts(c)}</bdi>
                      {c.spend && <bdi dir="ltr" className="num">{c.spend} · {c.leads} leads</bdi>}
                      {c.dates && <span className="inline-flex items-center gap-1"><CalendarDays className="size-3.5" aria-hidden /><bdi dir="ltr">{c.dates}</bdi></span>}
                      {c.progress && <bdi dir="ltr" className="num ms-auto" title="Checklist">✓ {c.progress}</bdi>}
                    </p>
                    {canEdit && (
                      <label className="mt-2 block"><span className="sr-only">Stage of {c.name}</span>
                        <Select className="field !min-h-10 !py-1 text-xs" value={c.status} disabled={pending} onChange={(e) => move(c.id, e.target.value as LabStatus)}>{LAB_STATUSES.map((x) => <option key={x} value={x} data-color={STATUS_META[x].color}>{STATUS_META[x].label}</option>)}</Select>
                      </label>
                    )}
                  </li>
                ))}
                {!list.length && <li className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-xs text-muted">Nothing here</li>}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
