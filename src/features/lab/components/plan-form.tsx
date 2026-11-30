"use client";
import { AdminForm } from "@/features/admin/components/admin-form";
import { Panel } from "@/features/admin/components/ui";
import { saveItemAction } from "../actions";
import { str } from "./use-lab-action";
import { Select } from "@/components/ui/select";
import { DateField } from "@/features/admin/components/date-picker";

export function PlanForm({ item, products, canEdit }: { item: { id: string; startDate: string; endDate: string; productId: string }; products: { id: string; name: string }[]; canEdit: boolean }) {
  return (
    <Panel title="Test dates and store product">
      <AdminForm hideSubmit={!canEdit} action={(_p, f) => saveItemAction({ id: item.id, startDate: str(f, "startDate"), endDate: str(f, "endDate"), productId: str(f, "productId") })}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <DateField label="Test starts" name="startDate" defaultValue={item.startDate} disabled={!canEdit} />
          <DateField label="Decide by" name="endDate" defaultValue={item.endDate} disabled={!canEdit} />
          <label><span className="label">Linked store product</span><Select name="productId" className="field" defaultValue={item.productId} disabled={!canEdit}><option value="">Not linked</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></label>
        </div>
      </AdminForm>
    </Panel>
  );
}
