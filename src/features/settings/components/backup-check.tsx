"use client";
import { useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, FileJson, Loader2, X } from "lucide-react";
import { DataTable, Td } from "./table";

type Report = { name: string; size: number; exportedAt: number | null; version: unknown; tables: { name: string; rows: number }[]; missing: string[]; extra: string[] };

/** Checks a backup file in the browser only — nothing is uploaded. Shows when it was made and how many rows each table holds. */
export function BackupCheck({ expected }: { expected: string[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [rep, setRep] = useState<Report | null>(null);

  async function check(file: File | undefined) {
    if (!file) return;
    setBusy(true); setErr(""); setRep(null);
    try {
      if (file.size > 200 * 1024 * 1024) throw new Error("This file is larger than 200 MB — too big to check in the browser.");
      const j: unknown = JSON.parse(await file.text());
      if (!j || typeof j !== "object" || !("tables" in j) || !j.tables || typeof j.tables !== "object") throw new Error("This doesn’t look like a backup from this store (no “tables” section).");
      const t = j.tables as Record<string, unknown>;
      const names = Object.keys(t);
      setRep({
        name: file.name, size: file.size,
        exportedAt: "exportedAt" in j && typeof j.exportedAt === "number" ? j.exportedAt : null,
        version: "version" in j ? j.version : null,
        tables: names.map((n) => ({ name: n, rows: Array.isArray(t[n]) ? (t[n] as unknown[]).length : 0 })),
        missing: expected.filter((n) => !names.includes(n)), extra: names.filter((n) => !expected.includes(n)),
      });
    } catch (e) { setErr(e instanceof SyntaxError ? "This file isn’t valid JSON — it may be cut short or edited." : e instanceof Error ? e.message : "Could not read the file."); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  }

  const total = rep?.tables.reduce((a, t) => a + t.rows, 0) ?? 0;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <input ref={input} type="file" accept="application/json,.json" className="sr-only" id="backup-file" onChange={(e) => void check(e.target.files?.[0])} />
        <label htmlFor="backup-file" className={`btn btn-outline ${busy ? "pointer-events-none opacity-60" : "cursor-pointer"}`}>{busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <FileJson className="size-4" aria-hidden />}Choose a backup file…</label>
        {rep && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRep(null)}><X className="size-4" aria-hidden />Clear</button>}
      </div>
      {err && <p role="alert" className="flex items-start gap-2 rounded-xl bg-danger/10 p-3 text-sm font-medium text-danger"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{err}</p>}
      {rep && (
        <div className="space-y-3" aria-live="polite">
          <p className={`flex items-start gap-2 rounded-xl p-3 text-sm font-semibold ${rep.missing.length ? "bg-amber-500/10 text-amber-700 dark:text-amber-400" : "bg-ok/10 text-ok"}`}>
            {rep.missing.length ? <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />}
            <span>{rep.missing.length ? `Readable, but ${rep.missing.length} expected table${rep.missing.length > 1 ? "s are" : " is"} missing: ${rep.missing.join(", ")}.` : "Looks complete — every table is present and readable."}</span>
          </p>
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div><dt className="text-xs font-bold uppercase tracking-wider text-muted">File</dt><dd className="truncate font-semibold" title={rep.name}>{rep.name}</dd></div>
            <div><dt className="text-xs font-bold uppercase tracking-wider text-muted">Made on</dt><dd className="font-semibold">{rep.exportedAt ? new Date(rep.exportedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "Unknown"}</dd></div>
            <div><dt className="text-xs font-bold uppercase tracking-wider text-muted">Size</dt><dd className="num font-semibold">{(rep.size / 1024 / 1024).toFixed(2)} MB</dd></div>
            <div><dt className="text-xs font-bold uppercase tracking-wider text-muted">Rows</dt><dd className="num font-semibold">{total.toLocaleString("en-GB")}</dd></div>
          </dl>
          <DataTable minWidth="22rem" head={["Table", { label: "Rows", end: true }]} caption="Tables in the file">
            {rep.tables.map((t) => <tr key={t.name}><Td className="font-mono text-xs">{t.name}{rep.extra.includes(t.name) && <span className="ms-2 text-muted">(not in current export)</span>}</Td><Td end className="num">{t.rows.toLocaleString("en-GB")}</Td></tr>)}
          </DataTable>
        </div>
      )}
    </div>
  );
}
