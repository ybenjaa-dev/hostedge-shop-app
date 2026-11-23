"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useToast } from "@/components/toast";

/** Small icon button that copies `value` to the clipboard and confirms with a check mark. */
export function CopyButton({ value, label, className = "" }: { value: string; label: string; className?: string }) {
  const [done, setDone] = useState(false);
  const toast = useToast();
  return (
    <button type="button" aria-label={`Copy ${label}`} title={`Copy ${label}`} className={`btn btn-ghost btn-sm !min-h-7 !px-1.5 text-muted hover:text-ink ${className}`}
      onClick={async () => {
        try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1500); } catch { toast("error", "Couldn’t copy"); }
      }}>
      {done ? <Check className="size-3.5 text-ok" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
    </button>
  );
}
