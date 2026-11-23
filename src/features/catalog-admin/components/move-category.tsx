"use client";
import { useTransition } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useToast } from "@/components/toast";
import { moveCategory } from "../category-actions";

export function MoveCategory({ id, name, first, last }: { id: string; name: string; first: boolean; last: boolean }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const go = (dir: "up" | "down") => start(async () => { const r = await moveCategory(id, dir); if (r?.error) toast("error", r.error); });
  const cls = "btn btn-ghost btn-sm !min-h-9 !w-9 !p-0";
  return (
    <span className="inline-flex" role="group" aria-label={`Reorder ${name}`}>
      <button type="button" className={cls} disabled={pending || first} onClick={() => go("up")} aria-label={`Move ${name} up`}><ArrowUp className="size-4" aria-hidden /></button>
      <button type="button" className={cls} disabled={pending || last} onClick={() => go("down")} aria-label={`Move ${name} down`}><ArrowDown className="size-4" aria-hidden /></button>
    </span>
  );
}
