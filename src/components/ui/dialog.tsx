"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Centered modal (bottom sheet on phones): Esc and backdrop close it, Tab stays inside, focus returns to the opener. */
export function Dialog({ open, onClose, title, sub, children, footer, size = "lg", busy }: {
  open: boolean; onClose: () => void; title: ReactNode; sub?: ReactNode; children: ReactNode; footer?: ReactNode; size?: "md" | "lg" | "xl"; busy?: boolean;
}) {
  const titleId = useId();
  const box = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const lock = useRef(busy);
  useEffect(() => { closeRef.current = onClose; lock.current = busy; });

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const root = box.current;
    const first = root?.querySelector<HTMLElement>("[data-autofocus]") ?? root?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? root)?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // a nested dialog (media picker) handles its own Escape
        if (e.defaultPrevented || document.querySelectorAll("[role=dialog]").length > 1) return;
        if (!lock.current) closeRef.current();
        return;
      }
      if (e.key !== "Tab" || !root) return;
      const items = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      if (!items.length) { e.preventDefault(); return; }
      const a = items[0]!, z = items[items.length - 1]!;
      if (!root.contains(document.activeElement)) { e.preventDefault(); a.focus(); }
      else if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    document.addEventListener("keydown", key);
    return () => { document.body.style.overflow = prev; document.removeEventListener("keydown", key); opener?.focus?.(); };
  }, [open]);

  if (!open) return null;
  const width = size === "xl" ? "sm:max-w-4xl" : size === "md" ? "sm:max-w-lg" : "sm:max-w-2xl";
  return (
    <div className="fixed inset-0 z-[85] grid place-items-end bg-black/50 backdrop-blur-[2px] sm:place-items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className={`flex max-h-[94dvh] w-full animate-fade flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-2xl outline-none sm:max-h-[90dvh] sm:rounded-3xl ${width}`}>
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0"><h2 id={titleId} className="display text-xl font-extrabold">{title}</h2>{sub && <p className="mt-0.5 text-sm text-muted">{sub}</p>}</div>
          <button type="button" className="btn btn-ghost btn-sm -me-2 shrink-0" aria-label="Close" onClick={onClose} disabled={busy}><X className="size-5" aria-hidden /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-bg px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}
