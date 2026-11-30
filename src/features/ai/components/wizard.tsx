"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Eye, Loader2, Plus, RefreshCw, Sparkles, Trash2, TriangleAlert, Wand2 } from "lucide-react";
import { Panel } from "@/features/admin/components/ui";
import { useConfirm } from "@/components/confirm";
import { useToast } from "@/components/toast";
import type { ActionState } from "@/features/admin/run";
import { aiAnglesAction, aiCreateAction, aiPageAction, aiPreviewAction } from "../lab-actions";
import { COPY_LANG_LABEL, COPY_LANGS, pageLanguages, type AdCopyDraft, type CopyLang, type MarketingAngle, type PageDraft, type PageLang, type PageResult } from "../results";

type Pick = MarketingAngle & { key: string; selected: boolean };
type Draft = { key: string; angle: MarketingAngle; pages: Partial<Record<PageLang, PageDraft>>; adCopy: AdCopyDraft[] };

const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);
const pairsText = (rows: [string, string][]) => rows.map(([a, b]) => `${a} | ${b}`).join("\n");
const pairs = (s: string) => lines(s).map((l) => { const i = l.indexOf("|"); return i < 0 ? [l, ""] as const : [l.slice(0, i).trim(), l.slice(i + 1).trim()] as const; });

function Text({ label, value, onChange, rows, dir }: { label: string; value: string; onChange: (v: string) => void; rows?: number; dir?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {rows ? <textarea className="field" rows={rows} dir={dir} value={value} onChange={(e) => onChange(e.target.value)} /> : <input className="field" dir={dir} value={value} onChange={(e) => onChange(e.target.value)} />}
    </label>
  );
}

function AngleCard({ a, onChange, onRemove }: { a: Pick; onChange: (patch: Partial<Pick>) => void; onRemove: () => void }) {
  const [editing, setEditing] = useState(!a.name);
  return (
    <li className={`rounded-2xl border-2 p-4 ${a.selected ? "border-brand bg-brand-soft/40" : "border-line bg-surface"}`}>
      <div className="flex items-start gap-3">
        <button type="button" role="checkbox" aria-checked={a.selected} aria-label={`Use ${a.name || "this angle"}`} onClick={() => onChange({ selected: !a.selected })} className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-md border-2 ${a.selected ? "border-brand bg-brand text-brand-ink" : "border-line"}`}>{a.selected && <Check className="size-4" aria-hidden />}</button>
        <div className="min-w-0 flex-1">
          <p className="font-extrabold">{a.name || "New angle"}</p>
          {a.buyer && <p className="text-sm text-muted">For {a.buyer}</p>}
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing((e) => !e)}>{editing ? "Done" : "Edit"}</button>
        <button type="button" className="btn btn-ghost btn-sm !px-2 text-danger" aria-label={`Remove ${a.name || "angle"}`} onClick={onRemove}><Trash2 className="size-4" aria-hidden /></button>
      </div>
      {editing ? (
        <div className="mt-3 space-y-3">
          <Text label="Angle name" value={a.name} onChange={(name) => onChange({ name })} />
          <Text label="Target buyer" value={a.buyer} onChange={(buyer) => onChange({ buyer })} />
          <Text label="Hook" value={a.hook} onChange={(hook) => onChange({ hook })} />
          <Text label="Headline" value={a.headline} onChange={(headline) => onChange({ headline })} />
          <Text label="Why it could work" value={a.why} rows={2} onChange={(why) => onChange({ why })} />
          <Text label="Objections (one per line)" value={a.objections.join("\n")} rows={3} onChange={(v) => onChange({ objections: v.split("\n") })} />
        </div>
      ) : (
        <div className="mt-3 space-y-2 text-sm">
          {a.hook && <p className="font-semibold">“{a.hook}”</p>}
          {a.headline && <p><span className="text-muted">Headline: </span>{a.headline}</p>}
          {a.why && <p>{a.why}</p>}
          {a.evidence.length > 0 && <div><p className="text-xs font-bold uppercase text-muted">Evidence from your data</p><ul className="list-disc ps-5">{a.evidence.map((e, i) => <li key={i}>{e}</li>)}</ul></div>}
          {a.evidence.length === 0 && <p className="text-xs text-muted">No evidence in your data supports this one yet.</p>}
          {a.objections.filter(Boolean).length > 0 && <div><p className="text-xs font-bold uppercase text-muted">Likely objections</p><ul className="list-disc ps-5">{a.objections.filter(Boolean).map((o, i) => <li key={i}>{o}</li>)}</ul></div>}
        </div>
      )}
    </li>
  );
}

function PageEditor({ draft, onChange }: { draft: Draft; onChange: (d: Draft) => void }) {
  const langs = Object.keys(draft.pages) as PageLang[];
  const [lang, setLang] = useState<PageLang>(langs[0]!);
  const [preview, setPreview] = useState(false);
  const page = draft.pages[lang]!;
  const set = (patch: Partial<PageDraft>) => onChange({ ...draft, pages: { ...draft.pages, [lang]: { ...page, ...patch } } });
  const dir = lang === "ar" ? "rtl" : "ltr";
  // keep what is typed while editing: the textarea is re-read from these strings, not from the parsed pairs
  const [benefits, setBenefits] = useState<Partial<Record<PageLang, string>>>({});
  const [faq, setFaq] = useState<Partial<Record<PageLang, string>>>({});
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {langs.map((l) => <button key={l} type="button" aria-pressed={lang === l} className={`btn btn-sm ${lang === l ? "btn-primary" : "btn-outline"}`} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}
        <button type="button" className="btn btn-ghost btn-sm ms-auto" aria-pressed={preview} onClick={() => setPreview((p) => !p)}><Eye className="size-4" aria-hidden />{preview ? "Back to editing" : "Preview"}</button>
      </div>
      {preview ? (
        <article dir={dir} lang={lang} className="space-y-3 rounded-2xl border border-line bg-bg p-5">
          <h3 className="display text-2xl font-extrabold">{page.title}</h3>
          <p className="text-muted">{page.shortDescription}</p>
          {page.intro.split("\n\n").map((p, i) => <p key={i}>{p}</p>)}
          {page.benefits.length > 0 && <ul className="list-disc space-y-1 ps-5">{page.benefits.map((b, i) => <li key={i}><strong>{b.title}</strong> {b.text}</li>)}</ul>}
          {page.faq.map((f, i) => <div key={i}><p className="font-bold">{f.question}</p><p>{f.answer}</p></div>)}
        </article>
      ) : (
        <div className="space-y-3">
          <Text label="Title" dir={dir} value={page.title} onChange={(title) => set({ title })} />
          <Text label="Short description" dir={dir} rows={2} value={page.shortDescription} onChange={(shortDescription) => set({ shortDescription })} />
          <Text label="Introduction" dir={dir} rows={5} value={page.intro} onChange={(intro) => set({ intro })} />
          <Text label="Benefits (one per line: title | text)" dir={dir} rows={5} value={benefits[lang] ?? pairsText(page.benefits.map((b) => [b.title, b.text]))} onChange={(v) => { setBenefits({ ...benefits, [lang]: v }); set({ benefits: pairs(v).map(([title, text]) => ({ title, text })) }); }} />
          <Text label="FAQ (one per line: question | answer)" dir={dir} rows={5} value={faq[lang] ?? pairsText(page.faq.map((f) => [f.question, f.answer]))} onChange={(v) => { setFaq({ ...faq, [lang]: v }); set({ faq: pairs(v).map(([question, answer]) => ({ question, answer })) }); }} />
          <div className="grid gap-3 md:grid-cols-2">
            <Text label="SEO title" dir={dir} value={page.seoTitle} onChange={(seoTitle) => set({ seoTitle })} />
            <Text label="SEO description" dir={dir} value={page.seoDescription} onChange={(seoDescription) => set({ seoDescription })} />
          </div>
        </div>
      )}
      {draft.adCopy.length > 0 && (
        <details className="rounded-xl border border-line p-3">
          <summary className="cursor-pointer font-bold">Ad copy ({draft.adCopy.length}) — saved to this product’s ad copy tab</summary>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            {draft.adCopy.map((c, i) => {
              const up = (patch: Partial<AdCopyDraft>) => onChange({ ...draft, adCopy: draft.adCopy.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
              return (
                <div key={i} className="space-y-2 rounded-xl border border-line p-3">
                  <p className="text-xs font-bold uppercase text-muted">{COPY_LANG_LABEL[c.language as CopyLang] ?? c.language}</p>
                  <Text label="Hook" dir="auto" value={c.hook} onChange={(hook) => up({ hook })} />
                  <Text label="Text" dir="auto" rows={4} value={c.primaryText} onChange={(primaryText) => up({ primaryText })} />
                  <Text label="Headline" dir="auto" value={c.headline} onChange={(headline) => up({ headline })} />
                </div>
              );
            })}
          </div>
        </details>
      )}
    </div>
  );
}

export function AiWizard({ itemId, linked, model, storeLangs }: { itemId: string; linked: { id: string; name: string } | null; model: string; storeLangs: string[] }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [withPages, setWithPages] = useState(true);
  const [brief, setBrief] = useState("");
  const [busy, setBusy] = useState("");
  const [angles, setAngles] = useState<Pick[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [usage, setUsage] = useState<string[]>([]);
  const [langs, setLangs] = useState<CopyLang[]>(() => { const l = COPY_LANGS.filter((c) => storeLangs.includes(c)); return l.length ? l : ["fr", "ar"]; });
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [main, setMain] = useState(0);
  const [created, setCreated] = useState<{ id: string; message: string } | null>(null);
  const chosen = angles.filter((a) => a.selected && a.name.trim());
  const pageLangs = pageLanguages(langs);

  const call = async (label: string, fn: () => Promise<ActionState>): Promise<NonNullable<ActionState> | null> => {
    setBusy(label);
    try {
      const r = await fn();
      if (!r || r.error) { toast("error", r?.error ?? "Something went wrong"); return null; }
      return r;
    } catch {
      toast("error", "The request did not finish. Check your connection and try again.");
      return null;
    } finally { setBusy(""); }
  };
  const note = (r: NonNullable<ActionState>) => { if (r.fields?.usage) setUsage((u) => [...u, r.fields!.usage!]); };

  const suggest = async () => {
    const r = await call("angles", () => aiAnglesAction({ itemId, withPages }));
    if (!r?.fields?.result) return;
    note(r);
    const data = JSON.parse(r.fields.result) as { angles: MarketingAngle[]; warnings: string[] };
    // regenerating keeps the angles already ticked (including hand-written ones)
    setAngles((old) => [...old.filter((a) => a.selected), ...data.angles.map((a) => ({ ...a, key: crypto.randomUUID(), selected: false }))]);
    setWarnings(data.warnings);
  };
  const write = async () => {
    if (drafts.length && !(await confirm("Writing again replaces the drafts below, including your edits."))) return;
    setDrafts([]); setCreated(null); setMain(0);
    const done: Draft[] = [];
    for (const [i, a] of chosen.entries()) {
      const { key, selected: _selected, ...angle } = a;
      const r = await call(`page ${i + 1} of ${chosen.length}`, () => aiPageAction({ itemId, withPages, angle: { ...angle, objections: angle.objections.filter(Boolean) }, languages: langs }));
      if (!r?.fields?.result) break;
      note(r);
      const data = JSON.parse(r.fields.result) as PageResult;
      done.push({ key, angle: { ...angle, objections: angle.objections.filter(Boolean) }, pages: data.pages, adCopy: data.adCopy });
      setDrafts([...done]);
      setWarnings((w) => [...new Set([...w, ...data.warnings])]);
    }
  };
  const create = async () => {
    const r = await call("create", () => aiCreateAction({ itemId, mainIndex: main, drafts: drafts.map(({ angle, pages, adCopy }) => ({ angle, pages, adCopy })) }));
    if (!r?.id) return;
    toast("success", r.message ?? "Saved");
    setCreated({ id: r.id, message: r.message ?? "Saved" });
    setDrafts([]);
  };

  return (
    <div className="space-y-5">
      <Panel title="1 · What the AI will read">
        <p className="text-sm text-muted">This product’s summary, notes, links, saved ads, ad copy, scorecard and basic numbers go to <b className="text-ink" dir="ltr">{model}</b>. No customer or order data is sent.</p>
        <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-4" checked={withPages} onChange={(e) => { setWithPages(e.target.checked); setBrief(""); }} />Also read the title and price from sellers’ product pages</label>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn btn-outline btn-sm" disabled={!!busy} onClick={async () => { if (brief) { setBrief(""); return; } const r = await call("preview", () => aiPreviewAction({ itemId, withPages })); if (r?.fields?.brief) setBrief(r.fields.brief); }}><Eye className="size-4" aria-hidden />{brief ? "Hide" : "Show exactly what is sent"}</button>
          <button type="button" className="btn btn-primary" disabled={!!busy} onClick={suggest}>{busy === "angles" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : angles.length ? <RefreshCw className="size-4" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}{busy === "angles" ? "Thinking… up to a minute" : angles.length ? "Suggest again" : "Suggest angles"}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAngles((a) => [...a, { key: crypto.randomUUID(), selected: true, name: "", buyer: "", hook: "", why: "", evidence: [], headline: "", objections: [] }])}><Plus className="size-4" aria-hidden />Write my own angle</button>
        </div>
        {brief && <pre dir="auto" className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-line bg-sunken p-3 text-xs">{brief}</pre>}
      </Panel>

      {warnings.length > 0 && (
        <div role="alert" className="rounded-2xl border border-line bg-sunken p-4">
          <p className="flex items-center gap-2 font-bold"><TriangleAlert className="size-4 text-danger" aria-hidden />Check before you publish</p>
          <ul className="mt-2 list-disc space-y-1 ps-5 text-sm">{warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
        </div>
      )}

      {angles.length > 0 && (
        <Panel title="2 · Pick your angles">
          <ul className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
            {angles.map((a) => <AngleCard key={a.key} a={a} onChange={(patch) => setAngles((l) => l.map((x) => (x.key === a.key ? { ...x, ...patch } : x)))} onRemove={() => setAngles((l) => l.filter((x) => x.key !== a.key))} />)}
          </ul>
          <fieldset className="mt-5">
            <legend className="label">Languages</legend>
            <div className="flex flex-wrap gap-2">
              {COPY_LANGS.map((l) => { const on = langs.includes(l); return <button key={l} type="button" aria-pressed={on} className={`btn btn-sm ${on ? "btn-primary" : "btn-outline"}`} onClick={() => setLangs((s) => (on ? s.filter((x) => x !== l) : [...s, l]))}>{on && <Check className="size-4" aria-hidden />}{COPY_LANG_LABEL[l]}</button>; })}
            </div>
            <p className="mt-1 text-xs text-muted">Pages: {pageLangs.map((p) => p.write).join(", ") || "pick a language"}. Darija is written into the Arabic page only when Arabic is not selected; ad copy gets every language.</p>
          </fieldset>
          <button type="button" className="btn btn-primary mt-4" disabled={!!busy || !chosen.length || !pageLangs.length || chosen.length > 8} onClick={write}>{busy.startsWith("page") ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Wand2 className="size-4" aria-hidden />}{busy.startsWith("page") ? `Writing ${busy}…` : `Write ${chosen.length || ""} page${chosen.length === 1 ? "" : "s"}`}</button>
        </Panel>
      )}

      {drafts.map((d, i) => (
        <Panel key={d.key} title={`3 · ${d.angle.name}`} actions={!linked && drafts.length > 1 ? <button type="button" aria-pressed={main === i} className={`btn btn-sm ${main === i ? "btn-primary" : "btn-outline"}`} onClick={() => setMain(i)}>{main === i ? "Main product page" : "Make main"}</button> : undefined}>
          <PageEditor draft={d} onChange={(next) => setDrafts((l) => l.map((x, j) => (j === i ? next : x)))} />
        </Panel>
      ))}

      {drafts.length > 0 && (
        <div className="sticky bottom-3 z-20 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface/95 p-3 shadow-lg backdrop-blur max-md:bottom-20">
          <p className="min-w-0 flex-1 text-sm font-semibold text-muted">{linked ? `${drafts.length} angle page${drafts.length > 1 ? "s" : ""} will be added to “${linked.name}” as drafts.` : drafts.length > 1 ? `1 product + ${drafts.length - 1} linked angle page${drafts.length > 2 ? "s" : ""}, all drafts.` : "1 draft product."}</p>
          <button type="button" className="btn btn-primary" disabled={!!busy} onClick={create}>{busy === "create" && <Loader2 className="size-4 animate-spin" aria-hidden />}Create drafts</button>
        </div>
      )}

      {created && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-4">
          <Check className="size-5 text-ok" aria-hidden />
          <p className="min-w-0 flex-1 font-bold">{created.message}. Nothing is visible to shoppers until you publish it.</p>
          <Link className="btn btn-primary btn-sm" href={`/admin/products/${created.id}`}>Open product</Link>
          <Link className="btn btn-outline btn-sm" href={`/admin/products/${created.id}/angles`}>Angle pages</Link>
        </div>
      )}
      {usage.length > 0 && <p className="text-xs text-muted" dir="ltr">AI usage this session: {usage.join("  |  ")}</p>}
      <Link href={`/admin/lab/${itemId}`} className="btn btn-ghost btn-sm"><ArrowLeft className="size-4" aria-hidden />Back to the product research</Link>
    </div>
  );
}
