"use client";
import { useId, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, FileSpreadsheet } from "lucide-react";
import { AdminForm } from "@/features/admin/components/admin-form";
import { parseCsv } from "@/lib/csv";
import { importProductsAction } from "./actions";

const MAX = 2_000_000;
const COLS = ["slug", "name_en", "name_fr", "name_ar", "price", "compare_at", "stock", "sku", "category", "status"] as const;

type Row = { n: number; cells: Record<string, string>; issues: string[] };

function analyse(text: string, categories: string[]) {
  if (!text.trim()) return null;
  const rows = parseCsv(text);
  const head = (rows.shift() ?? []).map((h) => h.trim().toLowerCase());
  const hasName = head.some((h) => h.startsWith("name_"));
  const headIssues: string[] = [];
  if (!head.includes("slug") && !hasName) headIssues.push("The header row needs at least a slug or a name_en column.");
  if (!head.includes("price")) headIssues.push("There is no price column — every product would fail.");
  const unknown = head.filter((h) => h && !["slug", "name_en", "name_fr", "name_ar", "short_en", "short_fr", "short_ar", "description_en", "description_fr", "description_ar", "price", "compare_at", "stock", "sku", "category", "status", "featured", "image"].includes(h));
  const slugs = new Map<string, number>();
  const out: Row[] = rows.map((r, i) => {
    const cells = Object.fromEntries(head.map((h, k) => [h, (r[k] ?? "").trim()]));
    const issues: string[] = [];
    if (!cells.name_en && !cells.name_fr && !cells.name_ar) issues.push("missing name");
    const price = (cells.price ?? "").replace(",", ".");
    if (!price || !Number.isFinite(Number(price)) || Number(price) < 0) issues.push("invalid price");
    if (cells.compare_at && (!Number.isFinite(Number(cells.compare_at.replace(",", "."))) || Number(cells.compare_at.replace(",", ".")) < 0)) issues.push("invalid compare_at");
    if (cells.stock && !/^\d+$/.test(cells.stock)) issues.push("stock must be a whole number");
    if (cells.category && !categories.includes(cells.category)) issues.push(`unknown category “${cells.category}” (will be left empty)`);
    const slug = cells.slug;
    if (slug) { if (slugs.has(slug)) issues.push(`same slug as row ${slugs.get(slug)}`); else slugs.set(slug, i + 2); }
    return { n: i + 2, cells, issues };
  });
  const blocking = (x: string) => !x.startsWith("unknown category");
  return { head, headIssues, unknown, rows: out, bad: out.filter((r) => r.issues.some(blocking)).length, warn: out.filter((r) => r.issues.length && !r.issues.some(blocking)).length };
}

export function ImportForm({ categories }: { categories: string[] }) {
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [err, setErr] = useState("");
  const [over, setOver] = useState(false);
  const id = useId();
  const a = useMemo(() => analyse(text, categories), [text, categories]);
  const total = a?.rows.length ?? 0;

  async function load(f: File | undefined) {
    if (!f) return;
    setErr("");
    if (f.size > MAX) { setErr("File too large (max 2 MB)."); return; }
    setText(await f.text()); setFileName(f.name);
  }
  const clear = () => { setText(""); setFileName(""); setErr(""); };

  return (
    <AdminForm action={importProductsAction} submitLabel={total ? `Import ${total} row${total === 1 ? "" : "s"}` : "Import"} resetOnSuccess onDone={(s) => { if (s?.ok) clear(); }} extra={<button type="button" className="btn btn-ghost btn-sm" onClick={clear} disabled={!text}>Clear</button>}>
      <input type="hidden" name="csv" value={text} />
      <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void load(e.dataTransfer.files[0]); }}
        className={`rounded-2xl border-2 border-dashed p-5 text-center transition ${over ? "border-brand bg-brand-soft" : "border-line"}`}>
        <FileSpreadsheet className="mx-auto size-8 text-muted" aria-hidden />
        <p className="mt-2 text-sm font-semibold">{fileName || "Drop a CSV file here"}</p>
        <label htmlFor={`${id}-f`} className="btn btn-outline btn-sm mt-2 cursor-pointer">Choose file</label>
        <input id={`${id}-f`} type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      <div>
        <label className="label" htmlFor={`${id}-t`}>…or paste CSV</label>
        <textarea id={`${id}-t`} rows={5} dir="ltr" className="field font-mono text-xs" value={text} onChange={(e) => { setText(e.target.value); setFileName(""); }} placeholder="slug,name_en,price,stock…" />
        {text.length > MAX && <p className="err">Too large (max 2 MB).</p>}
        {err && <p className="err">{err}</p>}
      </div>

      {a && (
        <section aria-label="Import preview" className="space-y-3">
          {a.headIssues.map((m) => <p key={m} role="alert" className="flex items-start gap-2 rounded-lg bg-danger/10 p-3 text-sm font-medium text-danger"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{m}</p>)}
          {!a.headIssues.length && (
            <p role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold">
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="size-4 text-ok" aria-hidden />{total - a.bad - a.warn} ready</span>
              {a.warn > 0 && <span className="text-accent">{a.warn} with warnings</span>}
              {a.bad > 0 && <span className="text-danger">{a.bad} will be skipped</span>}
            </p>
          )}
          {a.unknown.length > 0 && <p className="text-xs text-muted">Ignored columns: {a.unknown.join(", ")}</p>}
          {total > 0 && (
            <div className="dt-card"><div className="dt-scroll"><table className="dt" style={{ minWidth: "36rem" }}>
              <thead><tr><th scope="col" className="is-narrow">Row</th>{COLS.filter((c) => a.head.includes(c)).map((c) => <th key={c} scope="col">{c}</th>)}<th scope="col">Check</th></tr></thead>
              <tbody>{a.rows.slice(0, 8).map((r) => (
                <tr key={r.n}>
                  <td className="num text-muted">{r.n}</td>
                  {COLS.filter((c) => a.head.includes(c)).map((c) => <td key={c} className="max-w-40 truncate" dir="ltr">{r.cells[c] || <span className="text-muted">—</span>}</td>)}
                  <td className="min-w-48">{r.issues.length ? <span className={`text-xs font-semibold ${r.issues.every((x) => x.startsWith("unknown category")) ? "text-accent" : "text-danger"}`}>{r.issues.join("; ")}</span> : <CheckCircle2 className="size-4 text-ok" aria-label="OK" />}</td>
                </tr>))}</tbody>
            </table></div>{total > 8 && <p className="border-t border-line p-2 text-center text-xs text-muted">Showing the first 8 of {total} rows</p>}</div>
          )}
          {a.rows.filter((r) => r.issues.length).length > 8 && <p className="text-xs text-muted">Only the first rows are shown above; the import report lists any skipped rows after it finishes.</p>}
        </section>
      )}
    </AdminForm>
  );
}
