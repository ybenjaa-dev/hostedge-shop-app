"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { domainOf } from "../classify";
import type { Strength } from "../ads";

const STRENGTH_COLOR = ["#64748b", "#64748b", "#d97706", "#16a34a"];

export function StrengthBadge({ strength }: { strength: Strength }) {
  const color = STRENGTH_COLOR[strength.level];
  return <span title={`${strength.reason}. Heuristic, not proof of sales.`} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold" style={{ background: `color-mix(in srgb, ${color} 14%, transparent)`, color }}><span aria-hidden>{"●".repeat(strength.level) || "○"}</span>{strength.label}</span>;
}

export function ScoreBadge({ score }: { score: number | null }) {
  if (score === null) return <span className="rounded-full bg-sunken px-2 py-0.5 text-xs font-bold text-muted">No score</span>;
  const color = score >= 3.8 ? "#16a34a" : score >= 2.8 ? "#d97706" : "#dc2626";
  return <span className="num rounded-full px-2 py-0.5 text-xs font-extrabold" style={{ background: `color-mix(in srgb, ${color} 14%, transparent)`, color }}>★ {score.toFixed(1)}</span>;
}

/** The site's own icon, with its first letter when there is none. */
export function Favicon({ url }: { url: string }) {
  const [broken, setBroken] = useState(false);
  const host = domainOf(url);
  if (!host || broken) return <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded bg-sunken text-[11px] font-extrabold uppercase">{host[0] ?? "?"}</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`https://${host}/favicon.ico`} alt="" width={20} height={20} loading="lazy" referrerPolicy="no-referrer" className="size-5 shrink-0 rounded" onError={() => setBroken(true)} />;
}

/** A picture from another site (ad creative or landing page). Shows nothing when it no longer loads. */
export function RemoteImage({ src, alt, className }: { src: string; alt: string; className: string }) {
  const [broken, setBroken] = useState("");
  if (!src || broken === src) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" className={className} onError={() => setBroken(src)} />;
}

/** Copy a block of text. The label, not the text, is what screen readers hear. */
export function CopyText({ value, label, withText }: { value: string; label: string; withText?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className={withText ? "btn btn-outline btn-sm" : "btn btn-ghost btn-sm !min-h-10 !w-10 !p-0"} aria-label={done ? "Copied" : label} title={label}
      onClick={async () => { try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1600); } catch { /* clipboard blocked */ } }}>
      {done ? <Check className="size-4 text-ok" aria-hidden /> : <Copy className="size-4" aria-hidden />}{withText && (done ? "Copied" : label)}
    </button>
  );
}
