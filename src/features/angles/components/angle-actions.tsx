"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { useConfirm } from "@/components/confirm";
import { useToast } from "@/components/toast";
import type { ActionState } from "@/features/admin/run";
import { deleteAngleAction, setAngleStatusAction } from "../actions";

export function AngleRowActions({ id, name, status }: { id: string; name: string; status: "draft" | "published" }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const confirm = useConfirm();
  const act = (fn: () => Promise<ActionState>) => start(async () => {
    const r = await fn();
    if (!r || r.error) toast("error", r?.error ?? "Something went wrong");
    else { toast("success", r.message ?? "Saved"); router.refresh(); }
  });
  return (
    <>
      <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => act(() => setAngleStatusAction({ id, status: status === "published" ? "draft" : "published" }))}>{status === "published" ? "Unpublish" : "Publish"}</button>
      <button type="button" className="btn btn-ghost btn-sm !px-2 text-danger" disabled={pending} aria-label={`Delete ${name}`} onClick={async () => { if (await confirm(`Delete the angle page “${name}”? Its orders stay on the product.`)) act(() => deleteAngleAction(id)); }}><Trash2 className="size-4" aria-hidden /></button>
    </>
  );
}
