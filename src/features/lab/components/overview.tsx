"use client";
import { useRouter } from "next/navigation";
import { PackagePlus, Trash2 } from "lucide-react";
import { AdminForm } from "@/features/admin/components/admin-form";
import { Panel } from "@/features/admin/components/ui";
import { useConfirm } from "@/components/confirm";
import { LAB_STATUSES, PRIORITIES, STATUS_META, type LabStatus } from "../constants";
import { createProductFromItemAction, deleteItemAction, saveItemAction } from "../actions";
import { str, useLabAction } from "./use-lab-action";

export type OverviewData = { id: string; name: string; niche: string; status: LabStatus; priority: number; startDate: string; endDate: string; notes: string; productId: string };

export function OverviewForm({ item, products }: { item: OverviewData; products: { id: string; name: string }[] }) {
  return (
    <AdminForm sticky key={`${item.status}:${item.productId}`} action={(_p, f) => saveItemAction({ id: item.id, name: str(f, "name"), niche: str(f, "niche"), status: str(f, "status"), priority: str(f, "priority"), startDate: str(f, "startDate"), endDate: str(f, "endDate"), notes: String(f.get("notes") ?? ""), productId: str(f, "productId") })}>
      <Panel title="The idea">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="o-name">Product name</label><input id="o-name" dir="auto" name="name" required maxLength={120} className="field" defaultValue={item.name} /></div>
          <div><label className="label" htmlFor="o-niche">Niche</label><input id="o-niche" dir="auto" name="niche" maxLength={80} className="field" defaultValue={item.niche} /></div>
          <div><label className="label" htmlFor="o-status">Stage</label><select id="o-status" name="status" className="field" defaultValue={item.status}>{LAB_STATUSES.map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}</select></div>
          <div><label className="label" htmlFor="o-prio">Priority</label><select id="o-prio" name="priority" className="field" defaultValue={item.priority}>{PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</select></div>
          <div><label className="label" htmlFor="o-start">Test starts</label><input id="o-start" name="startDate" type="date" className="field" defaultValue={item.startDate} /></div>
          <div><label className="label" htmlFor="o-end">Decide by</label><input id="o-end" name="endDate" type="date" className="field" defaultValue={item.endDate} /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="o-product">Linked store product</label><select id="o-product" name="productId" className="field" defaultValue={item.productId}><option value="">Not linked</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
        </div>
      </Panel>
      <Panel title="Notes">
        <label className="sr-only" htmlFor="o-notes">Notes</label>
        <textarea id="o-notes" dir="auto" name="notes" rows={7} maxLength={20000} className="field" defaultValue={item.notes} placeholder="Angle, audience, supplier terms, what you learned…" />
      </Panel>
    </AdminForm>
  );
}

export function ItemActions({ id, name, linked, canCreate }: { id: string; name: string; linked: boolean; canCreate: boolean }) {
  const { pending, call } = useLabAction();
  const router = useRouter();
  const confirm = useConfirm();
  return (
    <>
      {!linked && canCreate && <button type="button" className="btn btn-primary" disabled={pending} onClick={() => call(() => createProductFromItemAction(id), (r) => { if (r.id) router.push(`/admin/products/${r.id}`); })}><PackagePlus className="size-4" aria-hidden />Create draft product</button>}
      <button type="button" className="btn btn-ghost text-danger" disabled={pending} onClick={async () => { if (await confirm({ message: `Delete “${name}” with its links, creatives and results? This cannot be undone.`, confirmLabel: "Delete", danger: true })) call(() => deleteItemAction(id), () => router.push("/admin/lab")); }}><Trash2 className="size-4" aria-hidden />Delete</button>
    </>
  );
}
