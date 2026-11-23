"use client";
import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { CheckCircle2, CircleDot } from "lucide-react";
import type { ActionState } from "../run";
import { SubmitButton } from "@/components/ui/submit";
import { useToast } from "@/components/toast";
import { useDrawerClose } from "./drawer";

/** <form> wired to a server action: toast on success/error, pending state, no double submit. `sticky` pins the save bar to the bottom with an unsaved-changes indicator, ⌘/Ctrl+S and a leave warning. */
export function AdminForm({ action, children, submitLabel = "Save", className = "space-y-5", hideSubmit, onDone, resetOnSuccess, extra, sticky }: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  children: ReactNode; submitLabel?: string; className?: string; hideSubmit?: boolean; onDone?: (s: ActionState) => void; resetOnSuccess?: boolean; extra?: ReactNode; sticky?: boolean;
}) {
  const [state, formAction] = useActionState(action, undefined);
  const toast = useToast();
  const closeDrawer = useDrawerClose();
  const ref = useRef<HTMLFormElement>(null);
  const last = useRef<number | undefined>(undefined);
  const submitted = useRef(0);
  const [edits, setEdits] = useState(0);
  const [saved, setSaved] = useState(0);
  const dirty = !!sticky && edits > saved;
  useEffect(() => {
    if (!state || state.ts === last.current) return;
    last.current = state.ts;
    if (state.error) toast("error", state.error);
    else if (state.ok) { toast("success", state.message ?? "Saved"); if (resetOnSuccess) ref.current?.reset(); closeDrawer?.(); setSaved(submitted.current); }
    onDone?.(state);
  }, [state, toast, onDone, resetOnSuccess, closeDrawer]);
  useEffect(() => {
    if (!dirty) return;
    const leave = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, [dirty]);
  useEffect(() => {
    if (!sticky) return;
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s" && ref.current?.contains(document.activeElement)) { e.preventDefault(); ref.current.requestSubmit(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [sticky]);
  return (
    <form ref={ref} action={formAction} className={className}
      onInput={sticky ? () => setEdits((n) => n + 1) : undefined}
      onSubmit={sticky ? () => { submitted.current = edits; } : undefined}>
      {state?.error && <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm font-medium text-danger">{state.error}</p>}
      {children}
      {!hideSubmit && (sticky ? (
        <div className="sticky bottom-3 z-20 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface/95 p-3 shadow-lg backdrop-blur max-md:bottom-20">
          <p role="status" className={`flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold ${dirty ? "text-danger" : "text-muted"}`}>
            {dirty ? <CircleDot className="size-4 shrink-0" aria-hidden /> : <CheckCircle2 className="size-4 shrink-0 text-ok" aria-hidden />}
            <span className="truncate">{dirty ? "You have unsaved changes" : "All changes saved"}</span>
          </p>
          {extra}
          <SubmitButton pendingText="Saving…">{submitLabel}</SubmitButton>
        </div>
      ) : <div className="flex items-center gap-3"><SubmitButton pendingText="Saving…">{submitLabel}</SubmitButton>{extra}</div>)}
    </form>
  );
}
