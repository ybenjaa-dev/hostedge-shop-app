"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Sparkles } from "lucide-react";
import { classify, QUICK_KINDS, QUICK_LABEL, type QuickKind } from "../classify";
import { parseAdText } from "../ads";
import { quickAddAction } from "../research-actions";
import { useLabAction } from "./use-lab-action";
import { Select } from "@/components/ui/select";

export function AdPreview({ text }: { text: string }) {
  const p = parseAdText(text);
  const rows = [["Advertiser", p.advertiser], ["Library ID", p.libraryId], ["Status", p.status === "unknown" ? "" : p.status], ["Started", p.startDate], ["Stopped", p.endDate], ["Ads with this creative", String(p.duplicates)], ["Platforms", p.platforms.join(", ")], ["Website", p.domain], ["Headline", p.headline], ["Button", p.cta]];
  return (
    <div className="rounded-2xl border border-line bg-sunken p-3 text-sm" aria-live="polite">
      <p className="mb-2 font-extrabold">Read from the text — check before adding</p>
      <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-2">{rows.map(([k, v]) => <div key={k} className="flex gap-2"><dt className="shrink-0 text-muted">{k}</dt><dd dir="auto" className="min-w-0 break-words font-semibold">{v || "—"}</dd></div>)}</dl>
      {p.primaryText && <p dir="auto" className="mt-2 line-clamp-4 whitespace-pre-line border-t border-line pt-2">{p.primaryText}</p>}
      {p.warnings.length > 0 && <ul className="mt-2 list-disc ps-5 text-xs font-semibold text-danger">{p.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
    </div>
  );
}

/** One box for anything: links are filed by where they point, copied ad text becomes an ad, the rest a note. */
export function QuickAdd({ itemId, items }: { itemId?: string; items?: { id: string; name: string }[] }) {
  const [text, setText] = useState("");
  const [override, setOverride] = useState<QuickKind | "">("");
  const [target, setTarget] = useState(itemId ?? "");
  const [name, setName] = useState("");
  const { pending, call } = useLabAction();
  const router = useRouter();
  const found = classify(text);
  const kind = override || found?.kind;
  const submit = () => {
    if (!found || pending) return;
    call(() => quickAddAction({ itemId: target || undefined, newName: name || undefined, text, kind: override || undefined }), (r) => {
      setText(""); setOverride(""); setName("");
      if (!itemId && r.id) router.push(`/admin/lab/${r.id}`);
    });
  };
  return (
    <form className="card space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <label className="flex items-center gap-2 text-sm font-extrabold" htmlFor="quick"><Sparkles className="size-4 text-brand" aria-hidden />Quick add</label>
      <textarea id="quick" dir="auto" rows={text.includes("\n") ? 6 : 2} maxLength={20000} className="field" value={text} onChange={(e) => { setText(e.target.value); setOverride(""); }}
        onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit(); } }}
        placeholder="Paste any link or text: Ad Library address, copied ad text, supplier or product page, picture, video, or just a thought" />
      {found && (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-40"><label className="label" htmlFor="quick-kind">Add as</label>
              <Select id="quick-kind" className="field" value={kind} onChange={(e) => setOverride(e.target.value as QuickKind)}>{QUICK_KINDS.map((k) => <option key={k} value={k}>{QUICK_LABEL[k]}</option>)}</Select></div>
            {!itemId && <div className="min-w-0 flex-1 basis-48"><label className="label" htmlFor="quick-item">To product</label>
              <Select id="quick-item" className="field" value={target} onChange={(e) => setTarget(e.target.value)}><option value="">New product</option>{items?.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</Select></div>}
            {!itemId && !target && <div className="min-w-0 flex-1 basis-48"><label className="label" htmlFor="quick-name">New product name</label><input id="quick-name" className="field" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Optional" /></div>}
            <button className="btn btn-primary" disabled={pending}><Plus className="size-4" aria-hidden />{pending ? "Adding…" : "Add"}</button>
          </div>
          {kind === "ad" && !found.url && <AdPreview text={text} />}
          {kind === "ad" && found.url && <p className="text-xs text-muted">Only the library ID is read from the address. Copy the ad card’s text from the Ad Library and paste it here (or in Ads) to fill in dates, copy and advertiser.</p>}
        </>
      )}
    </form>
  );
}
