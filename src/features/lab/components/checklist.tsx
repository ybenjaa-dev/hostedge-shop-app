"use client";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Panel } from "@/features/admin/components/ui";
import { saveChecklistAction } from "../actions";
import type { ChecklistEntry } from "../server";
import { useLabAction } from "./use-lab-action";

export function Checklist({ itemId, initial, canEdit }: { itemId: string; initial: ChecklistEntry[]; canEdit: boolean }) {
  const [list, setList] = useState(initial);
  const [text, setText] = useState("");
  const { pending, call } = useLabAction();
  const save = (next: ChecklistEntry[]) => { setList(next); call(() => saveChecklistAction({ itemId, checklist: next })); };
  const done = list.filter((c) => c.done).length;
  return (
    <Panel title="Launch checklist" actions={<span className="num text-sm font-bold text-muted">{done}/{list.length}</span>}>
      <progress className="mb-3 h-2 w-full accent-[var(--brand)]" value={done} max={list.length || 1} aria-label="Checklist progress" />
      <ul className="divide-y divide-line" aria-busy={pending}>
        {list.map((c, i) => (
          <li key={`${i}-${c.text}`} className="flex items-center gap-2">
            <label className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3">
              <input type="checkbox" className="size-5 shrink-0 accent-[var(--brand)]" checked={c.done} disabled={!canEdit || pending} onChange={(e) => save(list.map((x, k) => (k === i ? { ...x, done: e.target.checked } : x)))} />
              <span dir="auto" className={c.done ? "text-muted line-through" : ""}>{c.text}</span>
            </label>
            {canEdit && <button type="button" aria-label={`Remove “${c.text}”`} disabled={pending} className="btn btn-ghost btn-sm !min-h-10 !w-10 !p-0 text-muted" onClick={() => save(list.filter((_, k) => k !== i))}><Trash2 className="size-4" aria-hidden /></button>}
          </li>
        ))}
      </ul>
      {!list.length && <p className="py-4 text-center text-sm text-muted">No steps yet.</p>}
      {canEdit && (
        <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; save([...list, { text: text.trim(), done: false }]); setText(""); }}>
          <input className="field min-w-0 flex-1" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} placeholder="Add a step" aria-label="New step" />
          <button className="btn btn-outline" disabled={pending}><Plus className="size-4" aria-hidden />Add</button>
        </form>
      )}
    </Panel>
  );
}
