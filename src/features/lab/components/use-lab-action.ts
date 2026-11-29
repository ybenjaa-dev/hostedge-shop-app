"use client";
import { useCallback, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/toast";
import type { ActionState } from "@/features/admin/run";

/** Run a lab action with pending state, a toast either way and a refresh on success. */
export function useLabAction() {
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const call = useCallback((fn: () => Promise<ActionState>, onOk?: (s: NonNullable<ActionState>) => void) => {
    start(async () => {
      const r = await fn();
      if (!r || r.error) { toast("error", r?.error ?? "Something went wrong"); return; }
      toast("success", r.message ?? "Saved");
      router.refresh();
      onOk?.(r);
    });
  }, [toast, router]);
  return { pending, call };
}

export const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
