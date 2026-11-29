"use client";
import { useState } from "react";
import { Panel } from "@/features/admin/components/ui";
import { CRITERIA, overallScore, type CriterionId, type Scorecard } from "../score";
import { saveScoreAction } from "../research-actions";
import { ScoreBadge } from "./bits";
import { useLabAction } from "./use-lab-action";

export function ScorecardForm({ itemId, initial, canEdit }: { itemId: string; initial: Scorecard; canEdit: boolean }) {
  const [card, setCard] = useState(initial);
  const { pending, call } = useLabAction();
  const overall = overallScore(card);
  const set = (id: CriterionId, patch: { score?: number; reason?: string }) => setCard((c) => ({ ...c, [id]: { score: c[id]?.score ?? 3, reason: c[id]?.reason ?? "", ...patch } }));
  return (
    <Panel title="Scorecard" actions={<span className="flex items-center gap-2 text-xs text-muted"><ScoreBadge score={overall.score} />{overall.scored}/{CRITERIA.length}</span>}>
      <form onSubmit={(e) => {
        e.preventDefault();
        call(() => saveScoreAction({ itemId, scores: Object.fromEntries(CRITERIA.map((c) => [c.id, card[c.id] ?? null])) }));
      }}>
        <ul className="divide-y divide-line">
          {CRITERIA.map((c) => (
            <li key={c.id} className="grid gap-2 py-3 md:grid-cols-[15rem_auto_1fr] md:items-center md:gap-4">
              <div><p className="font-bold">{c.label}</p><p className="text-xs text-muted">{c.hint}</p></div>
              <fieldset className="flex items-center gap-1">
                <legend className="sr-only">{c.label}, 1 to 5</legend>
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className={`grid size-10 cursor-pointer place-items-center rounded-lg border text-sm font-extrabold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 ${card[c.id]?.score === n ? "border-brand bg-brand text-brand-ink" : "border-line"}`}>
                    <input type="radio" name={`score-${c.id}`} className="sr-only" disabled={!canEdit} checked={card[c.id]?.score === n} onChange={() => set(c.id, { score: n })} />{n}
                  </label>
                ))}
                {canEdit && card[c.id] && <button type="button" className="btn btn-ghost btn-sm !px-2 text-muted" onClick={() => setCard((x) => { const next = { ...x }; delete next[c.id]; return next; })}>Clear</button>}
              </fieldset>
              <input aria-label={`Why ${c.label.toLowerCase()} has this score`} dir="auto" maxLength={500} className="field" placeholder="Reason" disabled={!canEdit} value={card[c.id]?.reason ?? ""} onChange={(e) => set(c.id, { reason: e.target.value })} />
            </li>
          ))}
        </ul>
        {canEdit && <button className="btn btn-primary mt-3" disabled={pending}>{pending ? "Saving…" : "Save score"}</button>}
      </form>
    </Panel>
  );
}
