"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ExternalLink, Eye, Link2, MousePointerClick, Users } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Badge } from "@/features/admin/components/ui";
import { DataTable, Td } from "@/features/settings/components/table";
import { ActionButton } from "@/features/settings/components/action-button";
import { fileUrl } from "@/lib/storage";
import { continuePushAction } from "../actions";
import { explainStatus, fmtDate, fmtDuration, pct, type PushRow } from "../format";

export type SortKey = "date" | "delivered" | "failed" | "clicks";

const StatusBadge = ({ s }: { s: PushRow["status"] }) => (s === "sending" ? <Badge color="#d97706">Sending</Badge> : <Badge color="#16a34a">Sent</Badge>);

function Tile({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "ok" | "danger" }) {
  return (
    <div className="rounded-xl border border-line bg-bg p-3">
      <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{label}</p>
      <p className={`display num mt-0.5 text-xl font-extrabold ${tone === "ok" ? "text-ok" : tone === "danger" ? "text-danger" : ""}`}>{value}</p>
      {sub && <p className="text-xs text-muted">{sub}</p>}
    </div>
  );
}

function Detail({ m, brand, onClose }: { m: PushRow; brand: { name: string; icon: string }; onClose: () => void }) {
  const pending = Math.max(0, m.targeted - m.delivered - m.failed);
  const errorRows = Object.entries(m.errors).sort((a, b) => b[1] - a[1]);
  const other = m.failed - m.expired - errorRows.reduce((t, [, n]) => t + n, 0);
  const bar = (n: number) => (m.targeted ? `${(n / m.targeted) * 100}%` : "0%");
  return (
    <Dialog open onClose={onClose} size="xl" title={m.title} sub={<span className="inline-flex flex-wrap items-center gap-2"><StatusBadge s={m.status} />{fmtDate(m.at)} · by {m.by || "—"}</span>}
      footer={<>
        {m.status === "sending" && <ActionButton action={continuePushAction} fields={{ id: m.id }} className="btn btn-outline">Continue sending ({pending} left)</ActionButton>}
        <button type="button" className="btn btn-primary" onClick={onClose}>Done</button>
      </>}>
      <div className="grid gap-6 md:grid-cols-[1fr_16rem]">
        <div className="min-w-0 space-y-5">
          <section aria-label="Delivery">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Tile label="Targeted" value={m.targeted} />
              <Tile label="Delivered" value={m.delivered} sub={`${pct(m.delivered, m.targeted)}% of targeted`} tone="ok" />
              <Tile label="Failed" value={m.failed} sub={m.failed ? `${pct(m.failed, m.targeted)}%` : "none"} tone={m.failed ? "danger" : undefined} />
              <Tile label="Opened" value={m.clicks} sub={`${pct(m.clicks, m.delivered)}% of delivered`} />
            </div>
            <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-sunken" role="img" aria-label={`${m.delivered} delivered, ${m.failed} failed, ${pending} waiting`}>
              <span className="bg-ok" style={{ width: bar(m.delivered) }} /><span className="bg-danger" style={{ width: bar(m.failed) }} />
            </div>
            <p className="mt-1.5 flex flex-wrap gap-x-4 text-xs text-muted"><span><i className="me-1 inline-block size-2 rounded-full bg-ok" />Delivered</span><span><i className="me-1 inline-block size-2 rounded-full bg-danger" />Failed</span>{pending > 0 && <span>{pending} not sent yet</span>}</p>
          </section>

          <section aria-label="Failures">
            <h3 className="mb-2 text-sm font-extrabold">Why some failed</h3>
            {m.failed === 0 ? <p className="text-sm text-muted">Nothing failed.</p> : (
              <ul className="divide-y divide-line rounded-xl border border-line text-sm">
                {m.expired > 0 && <li className="flex items-start justify-between gap-3 px-3 py-2"><span><b>Subscription expired</b><span className="block text-xs text-muted">The visitor uninstalled, blocked notifications or cleared the browser. These devices were removed from your list.</span></span><span className="num font-bold">{m.expired}</span></li>}
                {errorRows.map(([code, n]) => <li key={code} className="flex items-start justify-between gap-3 px-3 py-2"><span><b>{code === "0" ? "No response" : `HTTP ${code}`}</b><span className="block text-xs text-muted">{explainStatus(code)}</span></span><span className="num font-bold">{n}</span></li>)}
                {other > 0 && <li className="flex items-start justify-between gap-3 px-3 py-2"><span><b>Unknown reason</b><span className="block text-xs text-muted">Failures recorded before reasons were tracked.</span></span><span className="num font-bold">{other}</span></li>}
              </ul>
            )}
          </section>

          <section aria-label="Details">
            <h3 className="mb-2 text-sm font-extrabold">Details</h3>
            <dl className="divide-y divide-line rounded-xl border border-line text-sm">
              <div className="grid gap-1 px-3 py-2 sm:grid-cols-[7rem_1fr]"><dt className="font-semibold text-muted">Message</dt><dd className="min-w-0 whitespace-pre-line break-words" dir="auto">{m.body}</dd></div>
              <div className="grid gap-1 px-3 py-2 sm:grid-cols-[7rem_1fr]"><dt className="font-semibold text-muted">Opens</dt><dd className="min-w-0 break-all" dir="ltr">{m.url ? <a href={m.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand hover:underline">{m.url}<ExternalLink className="size-3.5" aria-hidden /></a> : "/"}</dd></div>
              <div className="grid gap-1 px-3 py-2 sm:grid-cols-[7rem_1fr]"><dt className="font-semibold text-muted">Audience</dt><dd className="flex flex-wrap gap-1.5">{m.audience.length ? m.audience.map((c) => <span key={c} className="rounded-full bg-sunken px-2.5 py-0.5 text-xs font-bold">{c}</span>) : "Everyone who subscribed"}</dd></div>
              <div className="grid gap-1 px-3 py-2 sm:grid-cols-[7rem_1fr]"><dt className="font-semibold text-muted">Started</dt><dd>{fmtDate(m.at)}</dd></div>
              <div className="grid gap-1 px-3 py-2 sm:grid-cols-[7rem_1fr]"><dt className="font-semibold text-muted">Finished</dt><dd>{m.completedAt ? `${fmtDate(m.completedAt)} (${fmtDuration(m.completedAt - m.at)})` : m.status === "sending" ? "Still sending" : "—"}</dd></div>
              <div className="grid gap-1 px-3 py-2 sm:grid-cols-[7rem_1fr]"><dt className="font-semibold text-muted">Sent by</dt><dd>{m.by || "—"}</dd></div>
              <div className="grid gap-1 px-3 py-2 sm:grid-cols-[7rem_1fr]"><dt className="font-semibold text-muted">Message ID</dt><dd className="num break-all text-xs text-muted" dir="ltr">{m.id}</dd></div>
            </dl>
          </section>
        </div>
        <div aria-hidden className="md:sticky md:top-0 md:self-start">
          <p className="label">As it appeared</p>
          <div className="overflow-hidden rounded-2xl bg-surface shadow-md ring-1 ring-line">
            <div className="flex gap-3 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {brand.icon ? <img src={brand.icon} alt="" className="size-10 shrink-0 rounded-xl object-cover" /> : <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-sm font-bold text-brand-ink">{brand.name.slice(0, 1)}</span>}
              <div className="min-w-0"><p className="text-[11px] text-muted">{brand.name} · {fmtDate(m.at)}</p><p className="mt-0.5 text-sm font-bold">{m.title}</p><p className="text-[13px] leading-snug text-muted">{m.body}</p></div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {m.image && <img src={fileUrl(m.image)} alt="" className="aspect-[2/1] w-full object-cover" />}
          </div>
        </div>
      </div>
    </Dialog>
  );
}

function SortHead({ label, k, sort, dir, href }: { label: string; k: SortKey; sort: SortKey; dir: "asc" | "desc"; href: (k: SortKey) => string }) {
  const on = sort === k;
  const Icon = !on ? ArrowUpDown : dir === "asc" ? ArrowUp : ArrowDown;
  return <Link href={href(k)} scroll={false} aria-label={`Sort by ${label}`} className={`inline-flex items-center gap-1 ${on ? "text-ink" : ""}`}>{label}<Icon className="size-3.5" aria-hidden /></Link>;
}

/** History table; each row opens a detail dialog. Sorting/search/paging are URL-driven (see the page). */
export function HistoryTable({ rows, brand, sort, dir, q, status }: { rows: PushRow[]; brand: { name: string; icon: string }; sort: SortKey; dir: "asc" | "desc"; q: string; status: string }) {
  const sortHref = (k: SortKey) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q); if (status) u.set("status", status);
    u.set("sort", k); u.set("dir", sort === k && dir === "desc" ? "asc" : "desc");
    return `/admin/push?${u}`;
  };
  const [openId, setOpenId] = useState<string | null>(null);
  const cur = rows.find((r) => r.id === openId);
  const h = (label: string, k: SortKey) => ({ label: <SortHead label={label} k={k} sort={sort} dir={dir} href={sortHref} />, end: k !== "date" });
  return (
    <>
      <DataTable minWidth="52rem" caption="Sent notifications" head={["Message", h("Sent", "date"), "Audience", "Status", h("Delivered", "delivered"), h("Failed", "failed"), h("Opened", "clicks"), { label: <span className="sr-only">Details</span>, end: true }]}>
        {rows.map((m) => (
          <tr key={m.id} className="cursor-pointer" onClick={(e) => { if (!(e.target as HTMLElement).closest("a,button")) setOpenId(m.id); }}>
            <Td>
              <div className="flex items-center gap-3">
                {m.image ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={fileUrl(m.image, "thumb")} alt="" className="size-10 shrink-0 rounded-lg object-cover" /> : null}
                <div className="min-w-0"><b className="block max-w-[13rem] truncate">{m.title}</b><span className="block max-w-[13rem] truncate text-xs text-muted">{m.body}</span>{m.url && m.url !== "/" && <span className="flex max-w-[13rem] items-center gap-1 truncate text-xs text-muted" dir="ltr"><Link2 className="size-3 shrink-0" aria-hidden />{m.url}</span>}</div>
              </div>
            </Td>
            <Td className="num whitespace-nowrap text-muted">{fmtDate(m.at)}<div className="text-xs">{m.by || "—"}</div></Td>
            <Td><span className="inline-flex items-center gap-1 text-sm"><Users className="size-3.5 text-muted" aria-hidden /><span className="num font-semibold">{m.targeted}</span></span><div className="max-w-[10rem] truncate text-xs text-muted">{m.audience.length ? m.audience.join(" · ") : "Everyone"}</div></Td>
            <Td><StatusBadge s={m.status} /></Td>
            <Td end className="num">{m.delivered}<span className="text-xs text-muted"> / {m.targeted}</span></Td>
            <Td end className={`num ${m.failed ? "font-bold text-danger" : "text-muted"}`}>{m.failed}</Td>
            <Td end className="num"><span className="inline-flex items-center gap-1"><MousePointerClick className="size-3.5 text-muted" aria-hidden />{m.clicks}</span>{m.delivered ? <span className="text-xs text-muted"> ({pct(m.clicks, m.delivered)}%)</span> : null}</Td>
            <Td end><button type="button" className="btn btn-ghost btn-sm !px-2" title="View details" aria-label={`Details of “${m.title}”`} onClick={() => setOpenId(m.id)}><Eye className="size-4" aria-hidden /></button></Td>
          </tr>
        ))}
      </DataTable>
      {cur && <Detail m={cur} brand={brand} onClose={() => setOpenId(null)} />}
    </>
  );
}
