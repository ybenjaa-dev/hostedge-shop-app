"use client";
import { DataTable } from "@/features/settings/components/table";
import Link from "next/link";
import { useState, useTransition } from "react";
import { MessageCircle, Phone, Printer, Download, CheckCircle2, ArrowUp, ArrowDown, ChevronsUpDown, RefreshCw } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { CopyButton } from "./copy-button";
import { bulkStatusAction } from "../admin-actions";
import { useToast } from "@/components/toast";
import { ORDER_STATUSES } from "@/lib/order-status";
import { formatMoney } from "@/lib/money";
import { whatsappLink } from "@/lib/phone";
import { Badge } from "@/features/admin/components/ui";
import { Select } from "@/components/ui/select";

export type Row = { id: string; number: string; status: string; name: string; phone: string; city: string; total: number; currency: string; carrierId: string | null; trackingNumber: string | null; attempts: number; createdAt: number; itemsCount: number; shipmentError: string | null };
type Carrier = { id: string; name: string };

export function OrdersTable({ rows, labels, colors, carriers, bulkCarrier, statuses = [...ORDER_STATUSES], canPrint = true, sort = "newest", params = {} }: {
  sort?: string; params?: Record<string, string | undefined>;
  rows: Row[]; labels: Record<string, string>; colors: Record<string, string>; carriers: Carrier[];
  statuses?: string[]; canPrint?: boolean;
  bulkCarrier?: (ids: string[], carrierId: string) => Promise<{ orderId: string; ok: boolean; error?: string }[]>;
}) {
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [pending, start] = useTransition();
  const toast = useToast();
  const all = rows.length > 0 && sel.size === rows.length;
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const ids = [...sel];
  const bulkStatuses = statuses.filter((x) => x !== "postponed");
  const sortHref = (key: string) => { const u = new URLSearchParams(); for (const [k, v] of Object.entries({ ...params, sort: key, page: undefined })) if (v) u.set(k, v); return `?${u}`; };
  const sortHead = (label: string, first: string, second: string | null, end?: boolean) => {
    const on = sort === first ? "first" : second && sort === second ? "second" : null;
    const Icon = on === "first" ? ArrowDown : on === "second" ? ArrowUp : ChevronsUpDown;
    return { label: <Link href={sortHref(on === "first" ? second ?? "newest" : first)} scroll={false} aria-label={`Sort by ${label}`} className={`inline-flex items-center gap-1 hover:text-ink ${on ? "text-ink" : ""}`}>{label}<Icon className={`size-3.5 ${on ? "" : "opacity-40"}`} aria-hidden /></Link>, end };
  };

  const [modal, setModal] = useState(false);
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  const bulk = (target: string, n?: string) =>
    start(async () => {
      const r = await bulkStatusAction(ids, target, n);
      if (r.error) return toast("error", r.error);
      toast(r.failed.length ? "error" : "success", `${r.done} updated${r.failed.length ? `, ${r.failed.length} skipped (${r.failed[0]!.error})` : ""}`);
      setSel(new Set());
      location.reload();
    });

  const ago = (t: number) => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`; };

  return (
    <div>
      {sel.size > 0 && (
        <div className="sticky top-14 lg:top-12 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-brand bg-brand-soft p-3 shadow-lg" role="toolbar" aria-label="Bulk actions">
          <span className="text-sm font-bold">{sel.size} selected</span>
          {statuses.includes("confirmed") && <button className="btn btn-primary btn-sm" disabled={pending} onClick={() => bulk("confirmed")}><CheckCircle2 className="size-4" />Confirm</button>}
          <button className="btn btn-outline btn-sm" disabled={pending} onClick={() => { setTo(bulkStatuses.includes("confirmed") ? "confirmed" : bulkStatuses[0] ?? ""); setNote(""); setModal(true); }}><RefreshCw className="size-4" />Change status…</button>
          {bulkCarrier && carriers.length > 0 && (
            <Select aria-label="Send to carrier" className="field !min-h-9 !w-auto !py-1 text-sm" disabled={pending} value="" onChange={(e) => {
              const c = e.target.value; if (!c) return;
              start(async () => { const r = await bulkCarrier(ids, c); const bad = r.filter((x) => !x.ok); toast(bad.length ? "error" : "success", bad.length ? `${r.length - bad.length} sent, ${bad.length} failed: ${bad[0]!.error}` : `${r.length} sent to carrier`); location.reload(); });
            }}>
              <option value="">Send to carrier…</option>
              {carriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          )}
          {canPrint && <a className="btn btn-outline btn-sm" target="_blank" href={`/admin/print?type=slip&ids=${ids.join(",")}`}><Printer className="size-4" />Packing slips</a>}
          <a className="btn btn-outline btn-sm" href={`/admin/orders/export?ids=${ids.join(",")}`}><Download className="size-4" />CSV</a>
          <button className="btn btn-ghost btn-sm ms-auto" onClick={() => setSel(new Set())}>Clear</button>
        </div>
      )}
      <label className="mb-2 flex items-center gap-2 text-sm font-semibold md:hidden"><input type="checkbox" checked={all} onChange={() => setSel(all ? new Set() : new Set(rows.map((r) => r.id)))} className="size-5 accent-[var(--brand)]" />Select all on this page</label>
      <ul className="space-y-2 md:hidden" aria-label="Orders">
        {rows.map((r) => (
          <li key={r.id} data-selected={sel.has(r.id)} className="card flex gap-3 p-3 data-[selected=true]:border-brand data-[selected=true]:bg-brand-soft">
            <input type="checkbox" aria-label={`Select order ${r.number}`} checked={sel.has(r.id)} onChange={() => toggle(r.id)} className="mt-1 size-5 shrink-0 accent-[var(--brand)]" />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0"><Link href={`/admin/orders/${r.id}`} className="num font-extrabold text-brand">#{r.number}</Link><span className="ms-2 text-xs text-muted">{ago(r.createdAt)} ago</span></div>
                <p dir="ltr" className="num shrink-0 font-extrabold">{formatMoney(r.total, r.currency, "en")}</p>
              </div>
              <p className="mt-0.5 truncate font-semibold">{r.name} <span className="font-normal text-muted">· {r.city}</span></p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge color={colors[r.status]}>{labels[r.status] ?? r.status}</Badge>
                <span className="text-xs text-muted">{r.itemsCount} item{r.itemsCount === 1 ? "" : "s"}{r.carrierId ? ` · ${r.carrierId}` : ""}</span>
                <span className="ms-auto flex gap-1">
                  <a href={`tel:+${r.phone}`} aria-label={`Call ${r.name}`} className="btn btn-outline btn-sm !min-h-10 !px-3"><Phone className="size-4" /></a>
                  <a href={whatsappLink(r.phone)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${r.name}`} className="btn btn-outline btn-sm !min-h-10 !px-3 text-[#128c7e]"><MessageCircle className="size-4" /></a>
                </span>
              </div>
              {r.shipmentError && <p className="mt-1 truncate text-xs text-danger" title={r.shipmentError}>⚠ {r.shipmentError}</p>}
            </div>
          </li>
        ))}
      </ul>
      <div className="hidden md:block"><DataTable minWidth="44rem" head={[
        { label: <input type="checkbox" aria-label="Select all" checked={all} onChange={() => setSel(all ? new Set() : new Set(rows.map((r) => r.id)))} className="size-4 accent-[var(--brand)]" />, narrow: true },
        sortHead("Order", "newest", "oldest"), "Customer", { label: "City", className: "max-lg:hidden" }, sortHead("Status", "status", null), { label: "Carrier", className: "max-lg:hidden" }, sortHead("Total", "total_desc", "total_asc", true), { label: "Contact", end: true }]}>
        {rows.map((r) => (
          <tr key={r.id} data-selected={sel.has(r.id)}>
            <td><input type="checkbox" aria-label={`Select order ${r.number}`} checked={sel.has(r.id)} onChange={() => toggle(r.id)} className="size-4 accent-[var(--brand)]" /></td>
            <td><span className="inline-flex items-center"><Link href={`/admin/orders/${r.id}`} className="num font-extrabold text-brand hover:underline">#{r.number}</Link><CopyButton value={r.number} label="order number" /></span><p className="text-xs text-muted">{ago(r.createdAt)} ago · {r.itemsCount} item{r.itemsCount === 1 ? "" : "s"}</p></td>
            <td><p className="font-semibold">{r.name}</p><p className="flex items-center text-xs text-muted"><span dir="ltr" className="num">+{r.phone}</span><CopyButton value={`+${r.phone}`} label="phone" /></p><p className="text-xs text-muted lg:hidden">{r.city}</p></td>
            <td className="max-lg:hidden">{r.city}</td>
            <td><Badge color={colors[r.status]}>{labels[r.status] ?? r.status}</Badge>{r.status === "no_answer" && <span className="ms-1.5 text-xs font-bold text-muted">×{r.attempts}</span>}{r.shipmentError && <p className="mt-1 max-w-48 truncate text-xs text-danger" title={r.shipmentError}>⚠ {r.shipmentError}</p>}</td>
            <td className="text-xs max-lg:hidden">{r.carrierId ? <><span className="font-semibold capitalize">{r.carrierId}</span>{r.trackingNumber && <p dir="ltr" className="num text-muted">{r.trackingNumber}</p>}</> : <span className="text-muted">—</span>}</td>
            <td dir="ltr" className="num is-end font-bold">{formatMoney(r.total, r.currency, "en")}</td>
            <td><div className="flex justify-end gap-1">
              <a href={`tel:+${r.phone}`} aria-label={`Call ${r.name}`} className="btn btn-ghost btn-sm !px-2"><Phone className="size-4" /></a>
              <a href={whatsappLink(r.phone)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${r.name}`} className="btn btn-ghost btn-sm !px-2 text-[#128c7e]"><MessageCircle className="size-4" /></a>
            </div></td>
          </tr>
        ))}
      </DataTable></div>
      <Dialog open={modal} onClose={() => setModal(false)} busy={pending} size="md" title="Change status" sub={`${sel.size} order${sel.size === 1 ? "" : "s"} selected`}
        footer={<><button className="btn btn-ghost btn-sm" onClick={() => setModal(false)} disabled={pending}>Cancel</button><button className="btn btn-primary btn-sm" disabled={pending || !to} onClick={() => { setModal(false); bulk(to, note); }}>{pending ? <span className="spinner" /> : null}Update {sel.size}</button></>}>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="New status">
            {bulkStatuses.map((x) => (
              <label key={x} className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${to === x ? "border-brand bg-brand text-brand-ink" : "border-line bg-surface hover:bg-sunken"}`}>
                <input type="radio" name="bulk-status" value={x} checked={to === x} onChange={() => setTo(x)} className="sr-only" />{labels[x]}
              </label>
            ))}
          </div>
          <div><label className="label" htmlFor="bulk-note">Note (optional, added to each order’s timeline)</label><input id="bulk-note" className="field" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></div>
          <p className="text-xs text-muted">Orders that can’t move to this status from where they are will be skipped and reported. “Postponed” needs a date, so set it from the order page.</p>
        </div>
      </Dialog>
    </div>
  );
}
