"use client";
import { DataTable } from "@/features/settings/components/table";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { bulkProductsAction } from "./actions";
import { useConfirm } from "@/components/confirm";
import { useToast } from "@/components/toast";
import { fileUrl } from "@/lib/storage";
import { formatMoney, toMajorString } from "@/lib/money";
import { ExternalLink, Pencil } from "lucide-react";
import { tr } from "@/lib/i18n-core";
import { Badge } from "@/features/admin/components/ui";
import type { AdminProductRow } from "./queries";
import { Select } from "@/components/ui/select";

/** Click-to-edit number (price or stock): Enter or leaving the field saves, Escape cancels. */
function InlineEdit({ id, op, initial, display, label, className = "" }: { id: string; op: "price_set" | "stock_set"; initial: string; display: string; label: string; className?: string }) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(initial);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const cancelled = useRef(false);
  const save = () => {
    if (cancelled.current) { cancelled.current = false; setEditing(false); setVal(initial); return; }
    if (val.trim() === initial.trim()) { setEditing(false); return; }
    start(async () => {
      const r = await bulkProductsAction({ ids: [id], op, value: val.trim() });
      toast(r?.ok ? "success" : "error", r?.ok ? "Saved" : (r?.error ?? "Failed"));
      setEditing(false);
      if (r?.ok) router.refresh(); else setVal(initial);
    });
  };
  if (!editing) return (
    <button type="button" onClick={() => setEditing(true)} aria-label={`Edit ${label}`} title={`Edit ${label}`} className={`group/ie inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 hover:bg-sunken focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand ${className}`}>
      {display}<Pencil className="size-3 opacity-0 transition group-hover/ie:opacity-60 group-focus-visible/ie:opacity-60" aria-hidden />
    </button>
  );
  return (
    <span className="inline-flex items-center gap-1">
      <input autoFocus aria-label={label} dir="ltr" inputMode={op === "stock_set" ? "numeric" : "decimal"} value={val} disabled={pending} onChange={(e) => setVal(e.target.value)} onFocus={(e) => e.currentTarget.select()}
        onBlur={save} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { cancelled.current = true; e.currentTarget.blur(); } }}
        className="field num !min-h-9 !w-24 !px-2 !py-1 text-end text-sm" />
      {pending && <span className="spinner" aria-hidden />}
    </span>
  );
}

function StatusToggle({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const published = status === "published";
  return (
    <button type="button" disabled={pending} title={published ? "Click to unpublish" : "Click to publish"} aria-label={published ? "Published — click to set to draft" : "Draft — click to publish"}
      onClick={() => start(async () => { const r = await bulkProductsAction({ ids: [id], op: published ? "draft" : "publish" }); toast(r?.ok ? "success" : "error", r?.ok ? (published ? "Set to draft" : "Published") : (r?.error ?? "Failed")); if (r?.ok) router.refresh(); })}
      className="rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-50">
      <Badge color={published ? "#16a34a" : "#64748b"}>{published ? "Published" : "Draft"}</Badge>
    </button>
  );
}

export function ProductsTable({ rows, currency, categories }: { rows: AdminProductRow[]; currency: string; categories: { id: string; label: string }[] }) {
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [op, setOp] = useState("");
  const [val, setVal] = useState("");
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const ids = [...sel];
  const needsValue = ["category", "price_pct", "price_set", "stock_add", "stock_set"].includes(op);
  const ask = useConfirm();
  const apply = async () => {
    if (op === "delete" && !(await ask({ title: "Delete products", message: `Delete ${ids.length} product${ids.length === 1 ? "" : "s"}? This cannot be undone.`, confirmLabel: "Delete" }))) return;
    start(async () => {
      const r = await bulkProductsAction({ ids, op, value: val });
      toast(r?.ok ? "success" : "error", r?.message ?? r?.error ?? "Failed");
      if (r?.ok) { setSel(new Set()); setOp(""); setVal(""); router.refresh(); }
    });
  };
  return (
    <div>
      {sel.size > 0 && (
        <div className="sticky top-16 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-brand bg-brand-soft p-3 shadow-lg" role="toolbar" aria-label="Bulk edit">
          <b className="text-sm">{sel.size} selected</b>
          <Select aria-label="Bulk action" className="field !min-h-9 !w-auto !py-1 text-sm" value={op} onChange={(e) => { setOp(e.target.value); setVal(""); }}>
            <option value="">Bulk edit…</option><option value="publish">Publish</option><option value="draft">Set to draft</option><option value="featured_on">Feature on home</option><option value="featured_off">Unfeature</option><option value="category">Set category</option><option value="price_pct">Change price by %</option><option value="price_set">Set price</option><option value="stock_add">Add stock</option><option value="stock_set">Set stock</option><option value="delete">Delete</option>
          </Select>
          {op === "category" && <Select aria-label="Category" className="field !min-h-9 !w-auto !py-1 text-sm" value={val} onChange={(e) => setVal(e.target.value)}><option value="">None</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select>}
          {needsValue && op !== "category" && <input aria-label="Value" className="field !min-h-9 !w-28 !py-1 text-sm" value={val} onChange={(e) => setVal(e.target.value)} placeholder={op === "price_pct" ? "-10 or 15" : "value"} inputMode="decimal" />}
          <button className={`btn btn-sm ${op === "delete" ? "btn-danger" : "btn-primary"}`} disabled={pending || !op} onClick={apply}>{pending && <span className="spinner" />}Apply</button>
          <button className="btn btn-ghost btn-sm ms-auto" onClick={() => setSel(new Set())}>Clear</button>
        </div>
      )}
      <DataTable minWidth="52rem" head={[
        { label: <input type="checkbox" aria-label="Select all" className="size-4 accent-[var(--brand)]" checked={rows.length > 0 && sel.size === rows.length} onChange={() => setSel(sel.size === rows.length ? new Set() : new Set(rows.map((r) => r.id)))} />, narrow: true },
        "Product", "Status", "Category", { label: "Stock", end: true }, { label: "Price", end: true }, { label: <span className="sr-only">Actions</span>, end: true, narrow: true }]}>
            {rows.map((r) => (
              <tr key={r.id} data-selected={sel.has(r.id)}>
                <td><input type="checkbox" aria-label={`Select ${tr(r.name, "en")}`} className="size-4 accent-[var(--brand)]" checked={sel.has(r.id)} onChange={() => setSel((s) => { const n = new Set(s); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); return n; })} /></td>
                <td><Link href={`/admin/products/${r.id}`} className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {r.image ? <img src={fileUrl(r.image, "thumb")} alt="" className="size-11 rounded-lg object-cover" /> : <span className="size-11 rounded-lg bg-sunken" />}
                  <span><span className="block font-semibold hover:text-brand">{tr(r.name, "en")}</span><span className="text-xs text-muted">{r.sku ?? r.slug}{r.variants ? ` · ${r.variants} variants` : ""}</span></span></Link></td>
                <td><StatusToggle id={r.id} status={r.status} /></td>
                <td className="text-muted">{r.category ? tr(r.category, "en") : "—"}</td>
                <td className="is-end">{r.variants > 0
                  ? <Link href={`/admin/products/${r.id}`} title="Stock is per variant — open the product" className={`num font-semibold ${r.stock <= 0 ? "text-danger" : r.stock < 5 ? "text-accent" : ""}`}>{r.stock}<span className="ms-1 text-xs font-normal text-muted">({r.variants})</span></Link>
                  : <InlineEdit id={r.id} op="stock_set" initial={String(r.stock)} display={r.stock <= 0 ? "Out" : String(r.stock)} label={`stock of ${tr(r.name, "en")}`} className={`num font-semibold ${r.stock <= 0 ? "text-danger" : r.stock < 5 ? "text-accent" : ""}`} />}</td>
                <td dir="ltr" className="is-end"><InlineEdit id={r.id} op="price_set" initial={toMajorString(r.price, currency)} display={formatMoney(r.price, currency, "en")} label={`price of ${tr(r.name, "en")}`} className="num font-bold" /></td>
                <td className="is-end"><a href={`/p/${r.slug}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm !min-h-9 !w-9 !p-0" aria-label={`View ${tr(r.name, "en")} on the store`} title="View on store"><ExternalLink className="size-4" aria-hidden /></a></td>
              </tr>
            ))}
      </DataTable>
    </div>
  );
}
