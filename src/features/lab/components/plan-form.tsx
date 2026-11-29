"use client";
import { AdminForm } from "@/features/admin/components/admin-form";
import { Panel } from "@/features/admin/components/ui";
import { saveItemAction } from "../actions";
import { str } from "./use-lab-action";

export function PlanForm({ item, products, canEdit }: { item: { id: string; startDate: string; endDate: string; productId: string }; products: { id: string; name: string }[]; canEdit: boolean }) {
  return (
    <Panel title="Test dates and store product">
      <AdminForm hideSubmit={!canEdit} action={(_p, f) => saveItemAction({ id: item.id, startDate: str(f, "startDate"), endDate: str(f, "endDate"), productId: str(f, "productId") })}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label><span className="label">Test starts</span><input name="startDate" type="date" className="field" defaultValue={item.startDate} disabled={!canEdit} /></label>
          <label><span className="label">Decide by</span><input name="endDate" type="date" className="field" defaultValue={item.endDate} disabled={!canEdit} /></label>
          <label><span className="label">Linked store product</span><select name="productId" className="field" defaultValue={item.productId} disabled={!canEdit}><option value="">Not linked</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        </div>
      </AdminForm>
    </Panel>
  );
}
