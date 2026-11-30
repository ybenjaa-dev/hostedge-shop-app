"use client";
import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

/** Set a form input's value so React `onInput`/`onChange` and native form listeners (auto-submit, dirty tracking) all see it. */
export function emitValue(el: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

/**
 * Places a `popover="manual"` panel next to its trigger. The top layer means tables, drawers and dialogs never clip it;
 * it flips up near the bottom of the screen, becomes a bottom sheet on phones and closes on an outside press.
 */
export function useFloating(open: boolean, trigger: RefObject<HTMLElement | null>, onClose: () => void, minWidth = 208) {
  const root = useRef<HTMLSpanElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useLayoutEffect(() => {
    const el = pop.current, anchor = trigger.current;
    if (!open || !el || !anchor) return;
    if (typeof el.showPopover === "function" && !el.matches(":popover-open")) el.showPopover();
    const place = () => {
      const r = anchor.getBoundingClientRect();
      const vw = document.documentElement.clientWidth, vh = window.innerHeight;
      if (vw < 640) {
        Object.assign(el.style, { left: "8px", right: "auto", top: "auto", bottom: "8px", width: `${vw - 16}px`, maxHeight: `${Math.round(vh * 0.65)}px` });
        return;
      }
      const width = Math.min(Math.max(r.width, minWidth), vw - 16);
      const rtl = getComputedStyle(anchor).direction === "rtl";
      const left = Math.min(Math.max(8, rtl ? r.right - width : r.left), vw - width - 8);
      const below = vh - r.bottom - 12, above = r.top - 12;
      const up = below < 260 && above > below;
      Object.assign(el.style, { left: `${left}px`, right: "auto", width: `${width}px`, top: up ? "auto" : `${r.bottom + 4}px`, bottom: up ? `${vh - r.top + 4}px` : "auto", maxHeight: `${Math.max(160, Math.min(380, up ? above : below))}px` });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open, trigger, minWidth]);

  useEffect(() => {
    if (!open) return;
    const down = (e: Event) => { if (!root.current?.contains(e.target as Node)) close.current(); };
    document.addEventListener("pointerdown", down, true);
    return () => document.removeEventListener("pointerdown", down, true);
  }, [open]);

  return { root, pop };
}
