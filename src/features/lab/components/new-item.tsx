"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { LAB_STATUSES, PRIORITIES, STATUS_META } from "../constants";
import { saveItemAction } from "../actions";
import { str, useLabAction } from "./use-lab-action";
import { Select } from "@/components/ui/select";
import { DateField } from "@/features/admin/components/date-picker";

export function NewItemButton({ className = "btn btn-primary", startOpen = false }: { className?: string; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const { pending, call } = useLabAction();
  const router = useRouter();
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}><Plus className="size-4" aria-hidden />New product idea</button>
      <Dialog open={open} onClose={() => setOpen(false)} busy={pending} size="md" title="New product idea" sub="You can fill in the rest later."
        footer={<><button type="button" className="btn btn-ghost" onClick={() => setOpen(false)} disabled={pending}>Cancel</button><button type="submit" form="lab-new" className="btn btn-primary" disabled={pending}>{pending ? "Adding…" : "Add to the lab"}</button></>}>
        <form id="lab-new" className="space-y-4" onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          call(() => saveItemAction({ name: str(f, "name"), niche: str(f, "niche"), status: str(f, "status"), priority: str(f, "priority"), startDate: str(f, "startDate"), endDate: str(f, "endDate") }),
            (r) => { setOpen(false); if (r.id) router.push(`/admin/lab/${r.id}`); });
        }}>
          <div><label className="label" htmlFor="ln-name">Product name</label><input id="ln-name" name="name" required maxLength={120} className="field" data-autofocus placeholder="Magnetic building blocks" /></div>
          <div><label className="label" htmlFor="ln-niche">Niche</label><input id="ln-niche" name="niche" maxLength={80} className="field" placeholder="Kids toys" /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="ln-status">Stage</label><Select id="ln-status" name="status" className="field" defaultValue="idea">{LAB_STATUSES.map((s) => <option key={s} value={s} data-color={STATUS_META[s].color}>{STATUS_META[s].label}</option>)}</Select></div>
            <div><label className="label" htmlFor="ln-prio">Priority</label><Select id="ln-prio" name="priority" className="field" defaultValue="2">{PRIORITIES.map((p) => <option key={p.value} value={p.value} data-color={p.color}>{p.label}</option>)}</Select></div>
            <DateField label="Test starts" name="startDate" />
            <DateField label="Decide by" name="endDate" />
          </div>
        </form>
      </Dialog>
    </>
  );
}
