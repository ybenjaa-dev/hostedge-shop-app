"use client";
import { useRef, useState } from "react";
import { emitValue, useFloating } from "./floating";

const PRESETS = ["#0f766e", "#0d9488", "#16a34a", "#65a30d", "#ca8a04", "#d97706", "#ea580c", "#dc2626", "#e11d48", "#db2777", "#9333ea", "#7c3aed", "#4f46e5", "#2563eb", "#0284c7", "#0891b2", "#0f172a", "#334155", "#64748b", "#78716c", "#1f2937", "#000000", "#ffffff", "#f59e0b"];
const HEX = /^#[0-9a-fA-F]{6}$/;

function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [Math.round(h * 60), Math.round(s * 100), Math.round(l * 100)];
}
function toHex(h: number, s: number, l: number): string {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => { const k = (n + h / 30) % 12; return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/** The app's colour picker (native `type="color"` is banned by lint): a swatch that opens presets and HSL sliders. */
export function ColorSwatch({ value, onChange, label, name, className = "size-11" }: { value: string; onChange: (hex: string) => void; label: string; name?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { root, pop } = useFloating(open, button, () => setOpen(false), 272);
  const hex = HEX.test(value) ? value : "#000000";
  const [h, s, l] = toHsl(hex);
  const set = (v: string) => { if (input.current) emitValue(input.current, v); onChange(v); };
  const sliders: [string, number, number, (n: number) => string][] = [
    ["Hue", h, 360, (n) => toHex(n % 360, s || 60, l)],
    ["Saturation", s, 100, (n) => toHex(h, n, l)],
    ["Lightness", l, 100, (n) => toHex(h, s, n)],
  ];
  return (
    <span ref={root} className="relative inline-block shrink-0">
      {name && <input ref={input} type="text" tabIndex={-1} aria-hidden="true" name={name} value={value} readOnly className="pointer-events-none absolute bottom-0 h-px w-px opacity-0" />}
      <button ref={button} type="button" aria-label={label} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={`${className} block cursor-pointer rounded-lg border border-line p-1`}>
        <span className="block size-full rounded-md border border-black/10" style={{ backgroundColor: hex }} />
      </button>
      {open && (
        <div ref={pop} popover="manual" role="group" aria-label={label} onClick={(e) => { e.stopPropagation(); }} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); setOpen(false); button.current?.focus(); } }}
          className="fixed inset-auto m-0 overflow-y-auto rounded-2xl border border-line bg-surface p-3 text-ink shadow-2xl">
          <div className="grid grid-cols-8 gap-1.5">
            {PRESETS.map((p) => <button key={p} type="button" aria-label={p} aria-pressed={p === hex.toLowerCase()} onClick={() => set(p)} className="aspect-square rounded-md border border-black/15 aria-pressed:ring-2 aria-pressed:ring-brand aria-pressed:ring-offset-1" style={{ backgroundColor: p }} />)}
          </div>
          {sliders.map(([title, v, max, make]) => (
            <label key={title} className="mt-2 block text-xs font-bold text-muted">{title}
              <input type="range" min={0} max={max} value={v} onChange={(e) => { e.stopPropagation(); set(make(Number(e.target.value))); }} className="mt-1 block w-full accent-[var(--brand)]" />
            </label>
          ))}
          <label className="mt-2 block text-xs font-bold text-muted">Hex
            <input key={hex} defaultValue={hex} maxLength={7} dir="ltr" onInput={(e) => e.stopPropagation()} onChange={(e) => { e.stopPropagation(); if (HEX.test(e.target.value)) set(e.target.value.toLowerCase()); }} className="field num mt-1 uppercase" />
          </label>
        </div>
      )}
    </span>
  );
}
