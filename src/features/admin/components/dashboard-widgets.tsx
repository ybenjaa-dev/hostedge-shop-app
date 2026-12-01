import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Minus } from "lucide-react";

type Tone = "good" | "bad" | "flat";

/** Change versus the previous period. `kind` rel = % of previous, points = percentage points (for rates). */
export function Delta({ cur, prev, kind = "rel", goodWhen = "up" }: { cur: number; prev: number; kind?: "rel" | "points"; goodWhen?: "up" | "down" }) {
  if (kind === "rel" && prev === 0) return <span className="text-xs text-muted">{cur === 0 ? "no change" : "new"}</span>;
  const d = kind === "rel" ? (cur - prev) / Math.abs(prev) * 100 : cur - prev;
  const flat = Math.abs(d) < (kind === "rel" ? 0.5 : 0.1);
  if (flat) return <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-muted"><Minus className="size-3.5" aria-hidden />no change<span className="sr-only"> versus the previous period</span></span>;
  const tone: Tone = (d > 0) === (goodWhen === "up") ? "good" : "bad";
  const Icon = d > 0 ? ArrowUpRight : ArrowDownRight;
  const color = tone === "good" ? "text-ok" : tone === "bad" ? "text-danger" : "text-muted";
  const text = `${d > 0 ? "+" : ""}${Math.abs(d) >= 100 ? Math.round(d) : d.toFixed(1)}${kind === "rel" ? "%" : " pt"}`;
  return <span className={`inline-flex items-center gap-0.5 text-xs font-bold ${color}`}><Icon className="size-3.5" aria-hidden />{text}<span className="sr-only"> versus the previous period</span></span>;
}

/** Tiny dependency-free trend line. Decorative: the figure beside it carries the meaning. */
export function Sparkline({ values, color = "var(--brand)" }: { values: number[]; color?: string }) {
  if (values.length < 2 || values.every((v) => v === 0)) return <div className="h-5" aria-hidden />;
  const w = 120, h = 32, max = Math.max(...values), step = w / (values.length - 1);
  const pts = values.map((v, i) => [i * step, h - 3 - (v / max) * (h - 6)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-5 w-full" preserveAspectRatio="none" aria-hidden>
      <path d={`${line} L${w} ${h} L0 ${h} Z`} fill={color} opacity={0.12} />
      <path d={line} fill="none" stroke={color} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function KpiCard({ label, value, sub, delta, spark, tone, href }: { label: string; value: ReactNode; sub?: ReactNode; delta?: ReactNode; spark?: number[]; tone?: "ok" | "danger"; href?: string }) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="truncate text-[11px] font-bold uppercase tracking-wide text-muted" title={label}>{label}</p>
      </div>
      <p className={`display num text-lg font-extrabold leading-tight ${tone === "ok" ? "text-ok" : tone === "danger" ? "text-danger" : ""}`}>{value}</p>
      <p className="flex min-h-4 items-center gap-1.5 overflow-hidden whitespace-nowrap text-[11px] text-muted">{delta}{sub && <span className="truncate">{sub}</span>}</p>
      {spark && <div className="mt-0.5"><Sparkline values={spark} color={tone === "danger" ? "var(--danger)" : tone === "ok" ? "var(--ok)" : "var(--brand)"} /></div>}
    </>
  );
  const cls = "card block min-w-0 p-4";
  return href ? <Link href={href} className={`${cls} transition hover:border-ink/30 hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand`}>{body}</Link> : <div className={cls}>{body}</div>;
}

export type AttentionItem = { key: string; label: string; count: number; href: string; hint: string; tone: "warn" | "danger" };
/** Things waiting on someone, each linking to the page that fixes it. Hidden when everything is clear. */
export function AttentionStrip({ items }: { items: AttentionItem[] }) {
  const open = items.filter((i) => i.count > 0);
  if (!open.length) return <p className="flex items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-semibold text-ok" role="status">All clear — nothing is waiting on you right now.</p>;
  return (
    <ul aria-label="Needs your attention" className="flex flex-wrap gap-2">
      {open.map((i) => (
        <li key={i.key}>
          <Link href={i.href} title={i.hint} className="group flex items-center gap-2 rounded-lg border border-line bg-surface py-1 pe-2.5 ps-1 text-sm font-bold transition hover:border-ink/30 hover:bg-sunken focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
            <span className={`num grid min-w-7 place-items-center rounded-md px-1.5 py-0.5 font-extrabold ${i.tone === "danger" ? "bg-danger/10 text-danger" : "bg-accent/15 text-ink"}`}>{i.count}</span>
            {i.label}
            <ArrowRight className="size-3.5 text-muted transition group-hover:translate-x-0.5 rtl:rotate-180" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
