"use client";
import { useId, useRef, useState } from "react";
import { CURRENCIES, formatMoney } from "@/lib/money";

type Point = { label: string; value: number; prev?: number };

/** Column chart with a hover/touch/keyboard tooltip and an optional dashed line for the previous period. */
export function TrendChart({ data, label, kind, currency, compare }: { data: Point[]; label: string; kind: "count" | "money"; currency: string; compare?: boolean }) {
  const [active, setActive] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const id = useId();
  const fmt = (n: number) => (kind === "money" ? formatMoney(n, currency, "en") : String(n));
  const short = (n: number) => new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(kind === "money" ? n / 10 ** (CURRENCIES[currency]?.decimals ?? 2) : n);
  const showPrev = !!compare && data.some((d) => (d.prev ?? 0) > 0);
  const max = Math.max(kind === "money" ? 100 : 4, ...data.map((d) => d.value), ...(showPrev ? data.map((d) => d.prev ?? 0) : []));
  const W = 640, H = 200, L = 38, R = 8, T = 8, B = 24;
  const iw = W - L - R, ih = H - T - B, bw = iw / Math.max(1, data.length);
  const y = (v: number) => T + ih - (v / max) * ih;
  const step = Math.ceil(data.length / 8);
  const total = data.reduce((a, d) => a + d.value, 0);
  const total0 = data.reduce((a, d) => a + (d.prev ?? 0), 0);
  const at = (e: { clientX: number }) => {
    const r = svg.current?.getBoundingClientRect(); if (!r || !r.width) return;
    const x = ((e.clientX - r.left) / r.width) * W - L;
    setActive(Math.max(0, Math.min(data.length - 1, Math.floor(x / bw))));
  };
  const a = active == null ? null : data[active]!;
  const tipLeft = active == null ? 0 : ((L + active * bw + bw / 2) / W) * 100;
  const empty = total === 0 && total0 === 0;
  return (
    <figure className="relative">
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] rounded-lg" role="img" tabIndex={0} aria-label={`${label}: total ${fmt(total)}${showPrev ? `, previous period ${fmt(total0)}` : ""}. Use left and right arrow keys to read each day.`} aria-describedby={`${id}-tip`}
        onPointerMove={at} onPointerDown={at} onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)}
        onKeyDown={(e) => { if (e.key === "ArrowRight") { e.preventDefault(); setActive((i) => Math.min(data.length - 1, (i ?? -1) + 1)); } else if (e.key === "ArrowLeft") { e.preventDefault(); setActive((i) => Math.max(0, (i ?? data.length) - 1)); } else if (e.key === "Escape") setActive(null); }}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W - R} y1={y(max * f)} y2={y(max * f)} stroke="var(--line)" strokeDasharray={f ? "3 4" : undefined} />
            <text x={L - 6} y={y(max * f) + 3.5} textAnchor="end" fontSize="10" fill="var(--muted)">{short(max * f)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const bh = ih - (y(d.value) - T);
          return <rect key={d.label} x={L + i * bw + bw * 0.14} y={y(d.value)} width={bw * 0.72} height={Math.max(bh, d.value ? 2 : 0)} rx={Math.min(4, bw * 0.2)} fill="var(--brand)" opacity={active == null || active === i ? (d.value ? 1 : 0.25) : 0.45} />;
        })}
        {showPrev && <path d={data.map((d, i) => `${i ? "L" : "M"}${(L + i * bw + bw / 2).toFixed(1)} ${y(d.prev ?? 0).toFixed(1)}`).join(" ")} fill="none" stroke="var(--muted)" strokeWidth={1.5} strokeDasharray="4 3" />}
        {data.map((d, i) => i % step === 0 && <text key={d.label} x={L + i * bw + bw / 2} y={H - 6} textAnchor="middle" fontSize="10" fill="var(--muted)">{d.label.slice(5)}</text>)}
        {active != null && <line x1={L + active * bw + bw / 2} x2={L + active * bw + bw / 2} y1={T} y2={T + ih} stroke="var(--ink)" strokeOpacity={0.25} />}
      </svg>
      {empty && <p className="pointer-events-none absolute inset-0 grid place-items-center pb-6 text-sm text-muted">No data in this range</p>}
      <div id={`${id}-tip`} aria-live="polite" className={`pointer-events-none absolute top-0 z-10 w-max max-w-[14rem] -translate-x-1/2 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs shadow-lg ${a ? "" : "hidden"}`} style={{ left: `clamp(4.5rem, ${tipLeft}%, calc(100% - 4.5rem))` }}>
        {a && <><p className="font-bold">{a.label}</p><p className="num"><span className="me-1 inline-block size-2 rounded-sm bg-brand" aria-hidden /><bdi dir="ltr">{fmt(a.value)}</bdi></p>{showPrev && <p className="num text-muted"><span className="me-1 inline-block h-0 w-2 border-t-2 border-dashed border-muted align-middle" aria-hidden /><bdi dir="ltr">{fmt(a.prev ?? 0)}</bdi> before</p>}</>}
      </div>
      {showPrev && <figcaption className="mt-1 flex items-center gap-3 text-xs text-muted"><span className="inline-flex items-center gap-1"><span className="size-2 rounded-sm bg-brand" aria-hidden />This period</span><span className="inline-flex items-center gap-1"><span className="inline-block h-0 w-3 border-t-2 border-dashed border-muted" aria-hidden />Previous period</span></figcaption>}
    </figure>
  );
}
