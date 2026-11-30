"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { Bold, Eye, Heading, Italic, Link2, List, ListChecks, Pencil, Pin, PinOff, Plus, Bot } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Badge, Empty } from "@/features/admin/components/ui";
import { NOTE_META, NOTE_TYPES, type NoteType } from "../constants";
import { saveNoteAction } from "../research-actions";
import type { LabNote } from "../server";
import { RemoveButton } from "./entries";
import { CopyText } from "./bits";
import { Markdown } from "./markdown";
import { useLabAction } from "./use-lab-action";
import { Select } from "@/components/ui/select";

type Note = LabNote & { itemName?: string };
const day = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const TOOLS = [
  { label: "Bold", icon: Bold, before: "**", after: "**" }, { label: "Italic", icon: Italic, before: "*", after: "*" }, { label: "Heading", icon: Heading, before: "## ", after: "", line: true },
  { label: "List", icon: List, before: "- ", after: "", line: true }, { label: "Checklist", icon: ListChecks, before: "- [ ] ", after: "", line: true }, { label: "Link", icon: Link2, before: "[", after: "](https://)" },
] as const;

function Editor({ itemId, note, onClose }: { itemId: string; note: Note | null; onClose: () => void }) {
  const [body, setBody] = useState(note?.body ?? "");
  const [preview, setPreview] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const { pending, call } = useLabAction();
  const apply = (t: (typeof TOOLS)[number]) => {
    const el = area.current;
    if (!el) return;
    const a = "line" in t ? body.lastIndexOf("\n", el.selectionStart - 1) + 1 : el.selectionStart;
    const b = "line" in t ? a : el.selectionEnd;
    setBody(body.slice(0, a) + t.before + body.slice(a, b) + t.after + body.slice(b));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + t.before.length, b + t.before.length); });
  };
  return (
    <Dialog open onClose={onClose} busy={pending} title={note ? "Edit note" : "New note"} size="xl"
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose} disabled={pending}>Cancel</button><button type="submit" form="note-form" className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save note"}</button></>}>
      <form id="note-form" className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        call(() => saveNoteAction({ itemId, id: note?.id, type: String(f.get("type")), title: String(f.get("title")), body, tags: String(f.get("tags")).split(",").map((t) => t.trim()).filter(Boolean).slice(0, 12), pinned: f.get("pinned") === "on" }), onClose);
      }}>
        <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
          <label><span className="label">Type</span><Select name="type" className="field" defaultValue={note?.type ?? "research"}>{NOTE_TYPES.map((t) => <option key={t} value={t} data-color={NOTE_META[t].color}>{NOTE_META[t].label}</option>)}</Select></label>
          <label><span className="label">Title</span><input name="title" maxLength={160} dir="auto" className="field" defaultValue={note?.title} data-autofocus /></label>
        </div>
        <div>
          <div className="mb-1 flex flex-wrap items-center gap-1" role="toolbar" aria-label="Formatting">
            {TOOLS.map((t) => <button key={t.label} type="button" title={t.label} aria-label={t.label} disabled={preview} className="btn btn-ghost btn-sm !min-h-10 !w-10 !p-0" onClick={() => apply(t)}><t.icon className="size-4" aria-hidden /></button>)}
            <button type="button" aria-pressed={preview} className="btn btn-outline btn-sm ms-auto" onClick={() => setPreview((p) => !p)}><Eye className="size-4" aria-hidden />{preview ? "Write" : "Preview"}</button>
          </div>
          {preview ? <div className="min-h-48 rounded-xl border border-line p-3"><Markdown source={body || "Nothing to preview"} /></div>
            : <textarea ref={area} aria-label="Note text (markdown)" dir="auto" rows={10} maxLength={30000} className="field font-mono text-sm" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Markdown: **bold**, - lists, - [ ] to do, links" />}
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <label className="min-w-0 flex-1 basis-56"><span className="label">Tags (comma separated)</span><input name="tags" maxLength={400} className="field" defaultValue={note?.tags.join(", ")} placeholder="price, supplier, hook" /></label>
          <label className="flex min-h-11 items-center gap-2 font-semibold"><input type="checkbox" name="pinned" className="size-5 accent-[var(--brand)]" defaultChecked={note?.pinned} />Pin to the top</label>
        </div>
      </form>
    </Dialog>
  );
}

/** Notes of one product (itemId), or found across the whole lab (no itemId). */
export function Notes({ itemId, notes, canEdit, compact }: { itemId?: string; notes: Note[]; canEdit: boolean; compact?: boolean }) {
  const [editing, setEditing] = useState<Note | "new" | null>(null);
  const [type, setType] = useState<NoteType | "">("");
  const [q, setQ] = useState("");
  const { pending, call } = useLabAction();
  const needle = q.trim().toLowerCase();
  const list = notes.filter((n) => (!type || n.type === type) && (!needle || `${n.title} ${n.body} ${n.tags.join(" ")}`.toLowerCase().includes(needle)));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {!compact && itemId && <input type="search" aria-label="Search these notes" placeholder="Search notes" className="field !w-auto min-w-0 flex-1 basis-40" value={q} onChange={(e) => setQ(e.target.value)} />}
        {!compact && itemId && <Select aria-label="Note type" className="field !w-auto" value={type} onChange={(e) => setType(e.target.value as NoteType | "")}><option value="">All types</option>{NOTE_TYPES.map((t) => <option key={t} value={t} data-color={NOTE_META[t].color}>{NOTE_META[t].label}</option>)}</Select>}
        {canEdit && itemId && <button type="button" className="btn btn-outline btn-sm ms-auto" onClick={() => setEditing("new")}><Plus className="size-4" aria-hidden />New note</button>}
      </div>
      {!list.length ? <Empty title={notes.length ? "No note matches" : "No notes yet"} hint="Research, competitors, supplier terms, creative ideas, what a test taught you, decisions." /> : (
        <ul className={compact ? "space-y-3" : "grid gap-3 xl:grid-cols-2"}>
          {list.map((n) => (
            <li key={n.id} className="card flex flex-col gap-2 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge color={NOTE_META[n.type]?.color}>{NOTE_META[n.type]?.label ?? n.type}</Badge>
                {n.pinned && <Pin className="size-4 text-brand" aria-label="Pinned" />}
                {n.itemName && <Link href={`/admin/lab/${n.itemId}?tab=notes`} className="text-xs font-bold text-brand hover:underline">{n.itemName}</Link>}
                <span className="ms-auto flex">
                  <CopyText value={`${n.title ? `# ${n.title}\n\n` : ""}${n.body}`} label="Copy note" />
                  {canEdit && <button type="button" className="btn btn-ghost btn-sm !min-h-10 !w-10 !p-0" aria-label={n.pinned ? "Unpin" : "Pin"} disabled={pending} onClick={() => call(() => saveNoteAction({ itemId: n.itemId, id: n.id, pinned: !n.pinned }))}>{n.pinned ? <PinOff className="size-4" aria-hidden /> : <Pin className="size-4" aria-hidden />}</button>}
                  {canEdit && <button type="button" className="btn btn-ghost btn-sm !min-h-10 !w-10 !p-0" aria-label="Edit note" onClick={() => setEditing(n)}><Pencil className="size-4" aria-hidden /></button>}
                  {canEdit && !compact && <RemoveButton itemId={n.itemId} kind="note" entryId={n.id} label="this note" />}
                </span>
              </div>
              {n.title && <h3 dir="auto" className="font-extrabold">{n.title}</h3>}
              <div className={compact ? "max-h-32 overflow-hidden" : "max-h-72 overflow-y-auto"}><Markdown source={n.body} /></div>
              <p className="mt-auto flex flex-wrap items-center gap-x-2 text-xs text-muted">
                {n.authorKind === "ai" && <span className="inline-flex items-center gap-1 font-bold"><Bot className="size-3.5" aria-hidden />AI</span>}
                <span>{n.author}</span><span>{day(n.updatedAt)}</span>
                {n.tags.map((t) => <span key={t} className="rounded bg-sunken px-1.5">#{t}</span>)}
              </p>
            </li>
          ))}
        </ul>
      )}
      {editing && <Editor key={editing === "new" ? "new" : editing.id} itemId={editing === "new" ? itemId! : editing.itemId} note={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
