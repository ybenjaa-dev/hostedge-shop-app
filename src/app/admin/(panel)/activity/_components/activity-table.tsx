"use client";
import { useState } from "react";
import { Eye } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { DataTable, Td } from "@/features/settings/components/table";

export type ActivityRow = { id: string; at: number; user: string; action: string; entity: string; entityId: string; meta: string; href: string | null };

const fmt = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "medium", timeZone: "UTC" });
const short = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

/** Parses the stored meta as JSON when possible so it can be shown as key / value rows. */
function parseMeta(meta: string): { pairs: [string, string][] } | { raw: string } | null {
  if (!meta.trim()) return null;
  try {
    const o: unknown = JSON.parse(meta);
    if (o && typeof o === "object" && !Array.isArray(o)) return { pairs: Object.entries(o as Record<string, unknown>).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)] as [string, string]) };
  } catch { /* plain text */ }
  return { raw: meta };
}
const tone = (a: string) => (/delete|remove|block|refund|cancel/.test(a) ? "bg-danger/10 text-danger" : /create|add|import|upload/.test(a) ? "bg-ok/10 text-ok" : "bg-sunken text-ink");

export function ActivityTable({ rows }: { rows: ActivityRow[] }) {
  const [open, setOpen] = useState<ActivityRow | null>(null);
  const meta = open ? parseMeta(open.meta) : null;
  return (
    <>
      <DataTable caption="Activity log" head={["When", "User", "Action", "Target", "Details", { label: <span className="sr-only">Open</span>, narrow: true }]}>
        {rows.map((r) => (
          <tr key={r.id} className="cursor-pointer" onClick={() => setOpen(r)}>
            <Td className="num whitespace-nowrap text-muted"><time dateTime={new Date(r.at).toISOString()}>{short.format(r.at)}</time></Td>
            <Td className="font-semibold">{r.user || "system"}</Td>
            <Td><code className={`rounded px-1.5 py-0.5 text-xs font-bold ${tone(r.action)}`} dir="ltr">{r.action}</code></Td>
            <Td className="text-muted"><span dir="ltr">{r.entity}{r.entityId ? ` · ${r.entityId.length > 14 ? r.entityId.slice(0, 14) + "…" : r.entityId}` : ""}</span></Td>
            <Td className="max-w-xs truncate text-xs text-muted"><span dir="ltr">{r.meta}</span></Td>
            <Td><button type="button" className="btn btn-ghost btn-sm !min-h-9 !w-9 !p-0" aria-label={`View details: ${r.action}`} onClick={(e) => { e.stopPropagation(); setOpen(r); }}><Eye className="size-4" aria-hidden /></button></Td>
          </tr>
        ))}
      </DataTable>
      <Dialog open={!!open} onClose={() => setOpen(null)} size="md" title={open?.action ?? ""} sub={open ? `${open.user || "system"} · ${fmt.format(open.at)} UTC` : undefined}
        footer={open?.href ? <a href={open.href} className="btn btn-outline btn-sm">Open {open.entity}</a> : undefined}>
        {open && (
          <dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm">
            <dt className="text-muted">User</dt><dd className="font-semibold">{open.user || "system"}</dd>
            <dt className="text-muted">Action</dt><dd><code className="rounded bg-sunken px-1.5 py-0.5 text-xs font-bold" dir="ltr">{open.action}</code></dd>
            <dt className="text-muted">Target</dt><dd className="break-all" dir="ltr">{open.entity || "—"}{open.entityId ? ` · ${open.entityId}` : ""}</dd>
            <dt className="text-muted">Time</dt><dd className="num">{fmt.format(open.at)} UTC</dd>
            <dt className="text-muted">Log ID</dt><dd className="break-all text-xs text-muted" dir="ltr">{open.id}</dd>
            <dt className="text-muted">Details</dt>
            <dd className="min-w-0">
              {!meta ? <span className="text-muted">None recorded</span> : "pairs" in meta ? (
                meta.pairs.length ? <dl className="divide-y divide-line rounded-xl border border-line">{meta.pairs.map(([k, v]) => <div key={k} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] gap-3 px-3 py-2"><dt className="truncate font-semibold" dir="ltr">{k}</dt><dd className="break-words" dir="ltr">{v}</dd></div>)}</dl> : <span className="text-muted">None recorded</span>
              ) : <p className="whitespace-pre-wrap break-words rounded-xl border border-line bg-bg p-3" dir="ltr">{meta.raw}</p>}
            </dd>
          </dl>
        )}
      </Dialog>
    </>
  );
}
