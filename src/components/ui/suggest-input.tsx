"use client";
import { useId, useRef, useState, type InputHTMLAttributes } from "react";
import { useFloating } from "./floating";

/** A free-text input with suggestions (native `<datalist>` is banned by lint). */
export function SuggestInput({ suggestions, defaultValue = "", className = "field", ...props }: { suggestions: string[]; defaultValue?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "defaultValue" | "onChange" | "list">) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const shown = suggestions.filter((s) => s.toLowerCase().includes(value.trim().toLowerCase()) && s !== value).slice(0, 30);
  const visible = open && shown.length > 0;
  const { root, pop } = useFloating(visible, input, () => setOpen(false));
  const pick = (s: string) => { setValue(s); setOpen(false); setActive(-1); };
  return (
    <span ref={root} className="relative block w-full">
      <input {...props} ref={input} className={className} value={value} role="combobox" aria-expanded={visible} aria-controls={visible ? id : undefined} aria-autocomplete="list" autoComplete="off"
        onChange={(e) => { setValue(e.target.value); setOpen(true); setActive(-1); }} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (!visible) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(shown.length - 1, i + 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
          else if (e.key === "Enter" && shown[active]) { e.preventDefault(); pick(shown[active]); }
          else if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
        }} />
      {visible && (
        <div ref={pop} popover="manual" className="fixed inset-auto m-0 overflow-y-auto rounded-2xl border border-line bg-surface p-1 text-sm text-ink shadow-2xl">
          <ul id={id} role="listbox">
            {shown.map((s, i) => <li key={s} role="option" aria-selected={i === active} onPointerDown={(e) => { e.preventDefault(); pick(s); }} className={`min-h-10 cursor-pointer rounded-xl px-2.5 py-2 hover:bg-sunken ${i === active ? "bg-sunken" : ""}`}>{s}</li>)}
          </ul>
        </div>
      )}
    </span>
  );
}
