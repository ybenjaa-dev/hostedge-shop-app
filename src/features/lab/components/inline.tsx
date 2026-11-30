"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, Copy, PackagePlus, Pencil, Trash2, Sparkles } from "lucide-react";
import { useConfirm } from "@/components/confirm";
import { LAB_STATUSES, PRIORITIES, STATUS_META, type LabStatus } from "../constants";
import { createProductFromItemAction, deleteItemAction, saveItemAction } from "../actions";
import { bulkItemsAction, duplicateItemAction } from "../research-actions";
import { useLabAction } from "./use-lab-action";
import { Select } from "@/components/ui/select";
import { DateField } from "@/features/admin/components/date-picker";

export type QuickFields = { id: string; name: string; niche: string; status: LabStatus; priority: number; startDate: string; endDate: string; notes: string };

/** The facts that change most, editable where they are read. Each saves on change. */
export function QuickFacts({ item, canEdit }: { item: QuickFields; canEdit: boolean }) {
  const { pending, call } = useLabAction();
  const save = (patch: Record<string, string>) => call(() => saveItemAction({ id: item.id, ...patch }));
  return (
    <div className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy={pending}>
      <label><span className="label">Stage</span><Select className="field" value={item.status} disabled={!canEdit || pending} onChange={(e) => save({ status: e.target.value })}>{LAB_STATUSES.map((s) => <option key={s} value={s} data-color={STATUS_META[s].color}>{STATUS_META[s].label}</option>)}</Select></label>
      <label><span className="label">Priority</span><Select className="field" value={item.priority} disabled={!canEdit || pending} onChange={(e) => save({ priority: e.target.value })}>{PRIORITIES.map((p) => <option key={p.value} value={p.value} data-color={p.color}>{p.label}</option>)}</Select></label>
      <DateField key={`s${item.startDate}`} label="Test starts" name="startDate" defaultValue={item.startDate} disabled={!canEdit || pending} onChange={(v) => { if (v !== item.startDate) save({ startDate: v }); }} />
      <DateField key={`e${item.endDate}`} label="Decide by" name="endDate" defaultValue={item.endDate} disabled={!canEdit || pending} onChange={(v) => { if (v !== item.endDate) save({ endDate: v }); }} />
    </div>
  );
}

/** Name, niche and the short summary: shown as text, edited in place. */
export function Summary({ item, canEdit }: { item: QuickFields; canEdit: boolean }) {
  const [editing, setEditing] = useState(false);
  const { pending, call } = useLabAction();
  if (!editing) return (
    <div>
      <p dir="auto" className="whitespace-pre-line text-sm">{item.notes || <span className="text-muted">No summary yet: the angle, audience and why this product.</span>}</p>
      {canEdit && <button type="button" className="btn btn-ghost btn-sm mt-2 -ms-2" onClick={() => setEditing(true)}><Pencil className="size-4" aria-hidden />Edit name and summary</button>}
    </div>
  );
  return (
    <form className="space-y-3" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      call(() => saveItemAction({ id: item.id, name: String(f.get("name")), niche: String(f.get("niche")), notes: String(f.get("notes")) }), () => setEditing(false));
    }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label><span className="label">Product name</span><input name="name" required maxLength={120} dir="auto" className="field" defaultValue={item.name} /></label>
        <label><span className="label">Niche</span><input name="niche" maxLength={80} dir="auto" className="field" defaultValue={item.niche} /></label>
      </div>
      <label className="block"><span className="label">Summary</span><textarea name="notes" rows={5} maxLength={20000} dir="auto" className="field" defaultValue={item.notes} /></label>
      <div className="flex gap-2"><button className="btn btn-primary btn-sm" disabled={pending}>{pending ? "Saving…" : "Save"}</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>Cancel</button></div>
    </form>
  );
}

export function ItemActions({ id, name, linked, canCreate, archived }: { id: string; name: string; linked: boolean; canCreate: boolean; archived: boolean }) {
  const { pending, call } = useLabAction();
  const router = useRouter();
  const confirm = useConfirm();
  return (
    <>
      {!linked && canCreate && <button type="button" className="btn btn-primary" disabled={pending} onClick={() => call(() => createProductFromItemAction(id), (r) => { if (r.id) router.push(`/admin/products/${r.id}`); })}><PackagePlus className="size-4" aria-hidden />Create draft product</button>}
      {canCreate && <Link className="btn btn-outline btn-sm" href={`/admin/lab/${id}/ai`}><Sparkles className="size-4" aria-hidden />{linked ? "AI angle pages" : "Create with AI"}</Link>}
      <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => call(() => duplicateItemAction(id), (r) => { if (r.id) router.push(`/admin/lab/${r.id}`); })}><Copy className="size-4" aria-hidden />Duplicate</button>
      <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => call(() => bulkItemsAction({ ids: [id], op: archived ? "restore" : "archive" }))}>{archived ? <ArchiveRestore className="size-4" aria-hidden /> : <Archive className="size-4" aria-hidden />}{archived ? "Restore" : "Archive"}</button>
      <button type="button" className="btn btn-ghost btn-sm text-danger" disabled={pending} onClick={async () => { if (await confirm({ message: `Delete “${name}” with its links, ads, notes and results? This cannot be undone.`, confirmLabel: "Delete", danger: true })) call(() => deleteItemAction(id), () => router.push("/admin/lab")); }}><Trash2 className="size-4" aria-hidden />Delete</button>
    </>
  );
}
