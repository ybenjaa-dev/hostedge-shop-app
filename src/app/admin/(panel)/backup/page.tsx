import { Download, FileJson, FileSpreadsheet, ShieldCheck, TriangleAlert } from "lucide-react";
import { desc, eq } from "drizzle-orm";
import { requireOwner } from "@/lib/auth";
import { getEnv } from "@/lib/env";
import { getDb, schema } from "@/db";
import { ensureSchema } from "@/db/ensure-schema";
import { Empty, PageHeader, Panel, Stat } from "@/features/admin/components/ui";
import { DataTable, Td } from "@/features/settings/components/table";
import { BackupCheck } from "@/features/settings/components/backup-check";
import { BACKUP_TABLES, CSV_TABLES } from "@/features/settings/backup-tables";

export const metadata = { title: "Backup" };

const when = (ms: number) => new Date(ms).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

export default async function BackupPage() {
  await requireOwner();
  await ensureSchema();
  const DB = getEnv().DB;
  const rows = await Promise.all(BACKUP_TABLES.map(async (t) => {
    const r = await DB.prepare(`SELECT count(*) AS n FROM "${t.name}"${t.where ? ` WHERE ${t.where}` : ""}`).first<{ n: number }>().catch(() => null);
    return { name: t.name, n: r?.n ?? 0, omit: t.omitColumns ?? [] };
  }));
  const n = Object.fromEntries(rows.map((r) => [r.name, r.n]));
  const total = rows.reduce((a, r) => a + r.n, 0);
  const recent = await getDb().select({ id: schema.activityLog.id, who: schema.activityLog.userName, entity: schema.activityLog.entity, id2: schema.activityLog.entityId, at: schema.activityLog.createdAt })
    .from(schema.activityLog).where(eq(schema.activityLog.action, "backup.export")).orderBy(desc(schema.activityLog.createdAt)).limit(8);
  const last = recent.find((r) => r.entity === "json");
  const days = last ? Math.floor((Date.now() - last.at) / 86400000) : null;
  return (
    <div className="space-y-6">
      <PageHeader title="Backup & export" sub="Download your data. Exports never include passwords, sessions or carrier credentials." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Last full backup" value={last ? (days === 0 ? "Today" : `${days} d ago`) : "Never"} sub={last ? `${when(last.at)}${last.who ? ` · ${last.who}` : ""}` : "Download one below"} tone={days === null || days > 30 ? "danger" : "ok"} />
        <Stat label="Tables" value={BACKUP_TABLES.length} sub="in the full backup" />
        <Stat label="Rows" value={total.toLocaleString("en-GB")} sub="across all tables" />
        <Stat label="Orders" value={(n.orders ?? 0).toLocaleString("en-GB")} sub={`${(n.customers ?? 0).toLocaleString("en-GB")} customers`} />
      </div>
      {(days === null || days > 30) && (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm font-medium"><TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />{days === null ? "You haven’t downloaded a full backup yet." : `Your last full backup is ${days} days old.`} Download one regularly and keep it somewhere safe, off this computer.</p>
      )}
      <Panel title="Full backup (JSON)">
        <p className="mb-4 text-sm text-muted">Every table — {BACKUP_TABLES.length} in total, {total.toLocaleString("en-GB")} rows — streamed as a single JSON file. Large stores may take a minute to start downloading.</p>
        <a href="/api/admin/backup?format=json" download className="btn btn-primary"><FileJson className="size-4" aria-hidden />Download full backup</a>
        <details className="mt-5 rounded-xl border border-line">
          <summary className="cursor-pointer px-4 py-3 text-sm font-bold">What’s included ({BACKUP_TABLES.length} tables)</summary>
          <div className="border-t border-line p-3">
            <DataTable minWidth="26rem" caption="Tables in the full backup" head={["Table", { label: "Rows", end: true }, "Left out"]}>
              {rows.map((r) => <tr key={r.name}><Td className="font-mono text-xs">{r.name}</Td><Td end className="num">{r.n.toLocaleString("en-GB")}</Td><Td className="text-xs text-muted">{r.omit.length ? r.omit.join(", ") : "—"}</Td></tr>)}
            </DataTable>
          </div>
        </details>
      </Panel>
      <Panel title="Spreadsheets (CSV)">
        <ul className="divide-y divide-line">
          {CSV_TABLES.map((t) => (
            <li key={t} className="flex flex-wrap items-center gap-3 py-3">
              <FileSpreadsheet className="size-5 text-muted" aria-hidden />
              <span className="min-w-0 flex-1"><span className="block font-semibold capitalize">{t}</span><span className="num text-xs text-muted">{(n[t] ?? 0).toLocaleString("en-GB")} rows</span></span>
              <a href={`/api/admin/backup?format=csv&table=${t}`} download className="btn btn-outline btn-sm"><Download className="size-4" aria-hidden />Download CSV</a>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Check a backup file">
        <p className="mb-4 text-sm text-muted">Pick a backup you downloaded earlier to confirm it’s intact and see what’s inside. The file is read in your browser — nothing is uploaded and nothing on the store changes. Restoring a backup isn’t done from here.</p>
        <BackupCheck expected={BACKUP_TABLES.map((t) => t.name)} />
      </Panel>
      <Panel title="Recent exports">
        {recent.length === 0 ? <Empty title="No exports yet" hint="Every download is recorded here and in the activity log." /> : (
          <ul className="divide-y divide-line">{recent.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm">
              <span className="font-semibold">{r.entity === "json" ? "Full backup (JSON)" : `CSV · ${r.id2}`}</span>
              <span className="text-muted">{r.who ?? "Unknown"}</span>
              <span className="num ms-auto text-xs text-muted">{when(r.at)}</span>
            </li>
          ))}</ul>
        )}
      </Panel>
      <p className="flex items-start gap-2 text-sm text-muted"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden />Excluded for safety: password hashes, login sessions, invite tokens, carrier credentials and the install secret. Each export is recorded in the activity log.</p>
    </div>
  );
}
