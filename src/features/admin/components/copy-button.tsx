"use client";
import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";

/** Icon button that copies `value` (site-relative paths become full URLs) and flashes a check mark. */
export function CopyButton({ value, label = "Copy", className = "btn btn-ghost btn-sm !min-h-9 !w-9 !p-0" }: { value: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), 1600);
    return () => clearTimeout(t);
  }, [done]);
  return (
    <button type="button" className={className} aria-label={done ? "Copied" : `${label} ${value}`} title={done ? "Copied" : label}
      onClick={async () => { try { await navigator.clipboard.writeText(value.startsWith("/") ? `${location.origin}${value}` : value); setDone(true); } catch { /* clipboard blocked: nothing to do */ } }}>
      {done ? <Check className="size-4 text-ok" aria-hidden /> : <Copy className="size-4" aria-hidden />}
    </button>
  );
}
