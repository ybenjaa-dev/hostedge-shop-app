"use client";
import { useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Check, Copy, Eye, EyeOff, Globe, Image as ImageIcon } from "lucide-react";
import { useToast } from "@/components/toast";
import { useLangMetas } from "@/components/lang-context";
import { fileUrl } from "@/lib/storage";
import type { Lang } from "@/lib/i18n-core";
import { LangTabs, useAdminLangs } from "@/features/admin/components/lang-tabs";
import { MediaImageInput } from "@/features/media/image-input";

type Vals = Partial<Record<Lang, string>>;

/** Text input with a fixed unit (currency, %, min) shown inside the field's end edge. */
export function UnitInput({ id, name, unit, defaultValue, type = "text", inputMode = "decimal", min, max, step, required, placeholder }: {
  id: string; name: string; unit: string; defaultValue?: string | number; type?: "text" | "number"; inputMode?: "decimal" | "numeric"; min?: number; max?: number; step?: number | string; required?: boolean; placeholder?: string;
}) {
  return (
    <div className="relative">
      <input id={id} name={name} type={type} inputMode={inputMode} defaultValue={defaultValue} min={min} max={max} step={step} required={required} placeholder={placeholder} dir="ltr" className="field num text-start" style={{ paddingInlineEnd: `${Math.max(3, unit.length * 0.65 + 1.6)}rem` }} />
      <span aria-hidden className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-xs font-bold uppercase text-muted">{unit}</span>
    </div>
  );
}

/** Password-style input with a show/hide eye (API tokens). Empty submit keeps the saved secret on the server. */
export function SecretInput({ id, name, placeholder }: { id: string; name: string; placeholder?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input id={id} name={name} type={show ? "text" : "password"} autoComplete="off" spellCheck={false} dir="ltr" placeholder={placeholder} className="field" style={{ paddingInlineEnd: "3rem" }} />
      <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide value" : "Show value"} aria-pressed={show} className="absolute end-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-sunken hover:text-ink">
        {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      </button>
    </div>
  );
}

const noop = () => () => {};
/** Read-only value with a copy button. Pass `path` to copy the full address of this site (https://your-domain/path). */
export function CopyInput({ id, value, path }: { id: string; value?: string; path?: string }) {
  const origin = useSyncExternalStore(noop, () => location.origin, () => "");
  const text = value ?? `${origin}${path ?? ""}`;
  const [done, setDone] = useState(false);
  const toast = useToast();
  return (
    <div className="flex gap-2">
      <input id={id} readOnly value={text} dir="ltr" onFocus={(e) => e.currentTarget.select()} className="field min-w-0 flex-1 bg-sunken text-sm" />
      <button type="button" className="btn btn-outline btn-sm shrink-0 !min-h-[2.9rem]" onClick={async () => {
        try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1600); } catch { toast("error", "Could not copy — select the text and copy it manually"); }
      }}>
        {done ? <Check className="size-4 text-ok" aria-hidden /> : <Copy className="size-4" aria-hidden />}{done ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function useLangValues(initial: Vals[]) {
  const langs = useAdminLangs();
  const [active, setActive] = useState<Lang>(() => langs.find((l) => initial.some((v) => v[l.id]?.trim()))?.id ?? langs.find((l) => l.id === "fr")?.id ?? langs[0]?.id ?? "fr");
  return { langs, active, setActive };
}

const Counter = ({ n, soft, hard }: { n: number; soft: number; hard: number }) => (
  <span className={`num text-xs font-semibold ${n > hard ? "text-danger" : n > soft ? "text-[#b45309]" : "text-muted"}`}>{n}/{soft}{n > soft ? ` (up to ${hard} allowed)` : ""}</span>
);

/** A translated message (WhatsApp template): one textarea per language, placeholder chips that insert at the cursor, and a live example. */
export function TemplateField({ name, label, hint, value, placeholders, max = 800, storeName }: {
  name: string; label: string; hint?: string; value: Vals; placeholders: { key: string; label: string; sample: string }[]; max?: number; storeName: string;
}) {
  const id = useId();
  const { langs, active, setActive } = useLangValues([value]);
  const dirs = Object.fromEntries(useLangMetas().map((m) => [m.code, m.dir]));
  const [vals, setVals] = useState<Vals>(value);
  const refs = useRef<Partial<Record<Lang, HTMLTextAreaElement | null>>>({});
  const filled = Object.fromEntries(langs.map((l) => [l.id, !!vals[l.id]?.trim()])) as Record<Lang, boolean>;
  const insert = (token: string) => {
    const el = refs.current[active];
    if (!el) return;
    const a = el.selectionStart ?? el.value.length, b = el.selectionEnd ?? a;
    const next = el.value.slice(0, a) + token + el.value.slice(b);
    setVals((v) => ({ ...v, [active]: next }));
    el.dispatchEvent(new Event("input", { bubbles: true }));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + token.length, a + token.length); });
  };
  const samples: Record<string, string> = { store: storeName, ...Object.fromEntries(placeholders.map((p) => [p.key, p.sample])) };
  const preview = (vals[active] ?? "").replace(/\{(\w+)\}/g, (m, k: string) => samples[k] ?? m);
  const unknown = [...new Set([...(vals[active] ?? "").matchAll(/\{(\w+)\}/g)].map((m) => m[1]!))].filter((k) => !(k in samples));
  const len = (vals[active] ?? "").length;
  return (
    <fieldset className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><legend className="label !mb-0">{label}</legend><LangTabs active={active} onChange={setActive} filled={filled} idPrefix={id} /></div>
      {langs.map((l) => (
        <div key={l.id} role="tabpanel" id={`${id}-panel-${l.id}`} aria-labelledby={`${id}-tab-${l.id}`} hidden={active !== l.id}>
          <textarea ref={(el) => { refs.current[l.id] = el; }} name={`${name}.${l.id}`} rows={4} maxLength={max} dir={dirs[l.id] ?? "ltr"} className="field" aria-label={`${label} (${l.label})`} value={vals[l.id] ?? ""} onChange={(e) => setVals((v) => ({ ...v, [l.id]: e.target.value }))} />
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Insert placeholder">
        <span className="me-1 text-xs font-semibold text-muted">Insert:</span>
        {placeholders.map((p) => <button key={p.key} type="button" onClick={() => insert(`{${p.key}}`)} title={`${p.label} — e.g. ${p.sample}`} className="rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-bold max-sm:min-h-9 hover:border-brand hover:text-brand"><code>{`{${p.key}}`}</code></button>)}
        <span className="ms-auto"><Counter n={len} soft={max} hard={max} /></span>
      </div>
      {unknown.length > 0 && <p className="text-xs font-semibold text-danger">Unknown placeholder{unknown.length > 1 ? "s" : ""}: {unknown.map((k) => `{${k}}`).join(", ")} — it will be sent as typed.</p>}
      <div>
        <p className="mb-1 text-xs font-bold uppercase tracking-wider text-muted">Example message</p>
        <div dir={dirs[active] ?? "ltr"} className="max-w-md whitespace-pre-line rounded-2xl rounded-ss-sm border border-line bg-ok/10 px-3.5 py-2.5 text-sm shadow-sm">{preview || <span className="text-muted">Nothing written for this language yet.</span>}</div>
      </div>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </fieldset>
  );
}

/** Title + description per language with length guides, a search-result preview and the link-preview (share) image. */
export function SeoFields({ title, description, ogImage, storeName, tagline, siteUrl }: { title: Vals; description: Vals; ogImage: string; storeName: string; tagline: Vals; siteUrl: string }) {
  const id = useId();
  const { langs, active, setActive } = useLangValues([title, description]);
  const dirs = Object.fromEntries(useLangMetas().map((m) => [m.code, m.dir]));
  const [t, setT] = useState<Vals>(title);
  const [d, setD] = useState<Vals>(description);
  const [img, setImg] = useState(ogImage);
  const imgInput = useRef<HTMLInputElement>(null);
  const filled = Object.fromEntries(langs.map((l) => [l.id, !!(t[l.id]?.trim() || d[l.id]?.trim())])) as Record<Lang, boolean>;
  const shownTitle = t[active]?.trim() || storeName;
  const shownDesc = d[active]?.trim() || tagline[active]?.trim() || storeName;
  const host = siteUrl.replace(/^https?:\/\//, "");
  const dir = dirs[active] ?? "ltr";
  return (
    <div className="space-y-5">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-muted">What Google and social apps show. Empty fields fall back to your store name and tagline.</p><LangTabs active={active} onChange={setActive} filled={filled} idPrefix={id} /></div>
        {langs.map((l) => (
          <div key={l.id} role="tabpanel" id={`${id}-panel-${l.id}`} aria-labelledby={`${id}-tab-${l.id}`} hidden={active !== l.id} className="space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2"><label className="label !mb-0" htmlFor={`${id}-t-${l.id}`}>Home page title</label><Counter n={(t[l.id] ?? "").length} soft={60} hard={70} /></div>
              <input id={`${id}-t-${l.id}`} name={`seoTitle.${l.id}`} value={t[l.id] ?? ""} onChange={(e) => setT((v) => ({ ...v, [l.id]: e.target.value }))} maxLength={70} dir={dirs[l.id] ?? "ltr"} placeholder={storeName} className="field" />
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2"><label className="label !mb-0" htmlFor={`${id}-d-${l.id}`}>Description</label><Counter n={(d[l.id] ?? "").length} soft={160} hard={200} /></div>
              <textarea id={`${id}-d-${l.id}`} name={`seoDescription.${l.id}`} value={d[l.id] ?? ""} onChange={(e) => setD((v) => ({ ...v, [l.id]: e.target.value }))} maxLength={200} rows={3} dir={dirs[l.id] ?? "ltr"} placeholder={tagline[l.id] || "One or two sentences about what you sell."} className="field" />
            </div>
          </div>
        ))}
      </div>
      <div>
        <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted"><Globe className="size-3.5" aria-hidden />Search result preview</p>
        <div dir={dir} className="max-w-xl rounded-2xl border border-line bg-surface p-4">
          <p dir="ltr" className="truncate text-xs text-muted">{host || "your-store.com"}</p>
          <p className="mt-0.5 truncate text-lg font-semibold text-[#1a0dab] dark:text-[#8ab4f8]">{shownTitle.slice(0, 70)}</p>
          <p className="mt-0.5 line-clamp-2 text-sm text-muted">{shownDesc.slice(0, 160)}</p>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] sm:items-start">
        <div>
          <input ref={imgInput} type="hidden" name="ogImage" value={img} />
          <MediaImageInput label="Share image" value={img} fit="cover" size="size-24" onChange={(k) => { setImg(k); queueMicrotask(() => imgInput.current?.dispatchEvent(new Event("input", { bubbles: true }))); }} hint="Shown when your link is shared on WhatsApp, Facebook or X. 1200×630 px works best. Empty = no image." />
        </div>
        <div dir={dir} className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="grid aspect-[1.91/1] place-items-center bg-sunken">{img ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={fileUrl(img, "md")} alt="" className="size-full object-cover" /> : <ImageIcon className="size-7 text-muted" aria-hidden />}</div>
          <div className="space-y-0.5 p-3"><p dir="ltr" className="truncate text-[11px] uppercase text-muted">{host || "your-store.com"}</p><p className="truncate text-sm font-bold">{shownTitle}</p><p className="line-clamp-1 text-xs text-muted">{shownDesc}</p></div>
        </div>
      </div>
    </div>
  );
}

/** One order status: colour, a live badge and a label per language. */
export function StatusCard({ code, color, defaultColor, labels, langs, defaults }: { code: string; color: string; defaultColor: string; labels: Vals; langs: { id: Lang; dir: "ltr" | "rtl" }[]; defaults: Vals }) {
  const [c, setC] = useState(color);
  const [v, setV] = useState<Vals>(labels);
  const first = langs[0]?.id ?? "en";
  const edited = c.toLowerCase() !== defaultColor.toLowerCase() || langs.some((l) => (v[l.id] ?? "") !== (defaults[l.id] ?? ""));
  return (
    <div className="card space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: `color-mix(in srgb, ${c} 14%, transparent)`, color: c }}><span className="size-1.5 rounded-full" style={{ background: c }} />{v[first] || defaults[first] || code}</span>
        <label className="flex items-center gap-2 text-xs font-semibold text-muted">Color <input type="color" name={`st.${code}.color`} value={c} onChange={(e) => setC(e.target.value)} aria-label={`${code} color`} className="size-9 cursor-pointer rounded-lg border border-line bg-transparent p-0.5" /></label>
      </div>
      {langs.map((l) => (
        <div key={l.id} className="flex items-center gap-2"><span className="w-7 text-center text-[11px] font-extrabold uppercase text-muted">{l.id}</span>
          <input name={`st.${code}.label.${l.id}`} value={v[l.id] ?? ""} onChange={(e) => setV((x) => ({ ...x, [l.id]: e.target.value }))} dir={l.dir} maxLength={60} className="field" aria-label={`${code} label (${l.id})`} /></div>
      ))}
      <div className="flex items-center justify-between gap-2 text-xs text-muted"><code className="font-bold">{code}</code>
        {edited && <button type="button" className="font-bold text-brand hover:underline" onClick={() => { setC(defaultColor); setV(defaults); }}>Reset to default</button>}</div>
    </div>
  );
}

/** Heading + short help for a settings group inside a Panel. */
export const Help = ({ children }: { children: ReactNode }) => <p className="mb-4 text-sm text-muted">{children}</p>;
