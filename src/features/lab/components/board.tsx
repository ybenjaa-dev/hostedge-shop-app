"use client";
import { useState } from "react";
import Link from "next/link";
import { CalendarDays, ImageIcon } from "lucide-react";
import { fileUrl } from "@/lib/storage";
import { LAB_STATUSES, STATUS_META, type LabStatus } from "../constants";
import { saveItemAction } from "../actions";
import { useLabAction } from "./use-lab-action";

export type BoardCard = { id: string; name: string; niche: string; status: LabStatus; priority: number; cover: string | null; dates: string; spend: string | null; leads: number; progress: string };

/** Columns by stage. Cards move by dragging, or with the "Stage" menu on each card (keyboard and touch). */
export function Board({ cards, canEdit }: { cards: BoardCard[]; canEdit: boolean }) {
  const { pending, call } = useLabAction();
  const [over, setOver] = useState<LabStatus | null>(null);
  const move = (id: string, status: LabStatus) => { if (cards.find((c) => c.id === id)?.status !== status) call(() => saveItemAction({ id, status })); };
  return (
    <div className="relative flex snap-x gap-3 overflow-x-auto pb-3" aria-busy={pending}>
      {LAB_STATUSES.map((s) => {
        const list = cards.filter((c) => c.status === s);
        return (
          <section key={s} aria-label={STATUS_META[s].label}
            onDragOver={canEdit ? (e) => { e.preventDefault(); setOver(s); } : undefined}
            onDragLeave={() => setOver((o) => (o === s ? null : o))}
            onDrop={canEdit ? (e) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData("text/plain"); if (id) move(id, s); } : undefined}
            className={`w-[17rem] shrink-0 snap-start rounded-2xl border bg-sunken p-2 transition ${over === s ? "border-brand" : "border-line"}`}>
            <h2 className="flex items-center gap-2 px-2 py-1.5 text-sm font-extrabold"><span className="size-2.5 rounded-full" style={{ background: STATUS_META[s].color }} />{STATUS_META[s].label}<span className="num ms-auto text-xs text-muted">{list.length}</span></h2>
            <ul className="space-y-2">
              {list.map((c) => (
                <li key={c.id} draggable={canEdit} onDragStart={(e) => e.dataTransfer.setData("text/plain", c.id)} className={`card p-2.5 ${canEdit ? "cursor-grab active:cursor-grabbing" : ""}`}>
                  <Link href={`/admin/lab/${c.id}`} className="flex gap-2.5">
                    <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-sunken">
                      {c.cover ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={fileUrl(c.cover, "thumb")} alt="" className="size-full object-cover" /> : <ImageIcon className="size-5 text-muted" aria-hidden />}
                    </span>
                    <span className="min-w-0">
                      <span dir="auto" className="line-clamp-2 text-sm font-bold">{c.name}</span>
                      <span className="block truncate text-xs text-muted">{c.niche || "No niche"}{c.priority === 1 && <b className="ms-1.5 text-danger">High</b>}</span>
                    </span>
                  </Link>
                  <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                    {c.dates && <span className="inline-flex items-center gap-1"><CalendarDays className="size-3.5" aria-hidden /><bdi dir="ltr">{c.dates}</bdi></span>}
                    {c.spend && <span className="num">{c.spend} · {c.leads} leads</span>}
                    <span className="num ms-auto">{c.progress}</span>
                  </p>
                  {canEdit && (
                    <label className="mt-2 block">
                      <span className="sr-only">Stage of {c.name}</span>
                      <select className="field !min-h-10 !py-1 text-xs" value={c.status} disabled={pending} onChange={(e) => move(c.id, e.target.value as LabStatus)}>
                        {LAB_STATUSES.map((x) => <option key={x} value={x}>{STATUS_META[x].label}</option>)}
                      </select>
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
  );
}
