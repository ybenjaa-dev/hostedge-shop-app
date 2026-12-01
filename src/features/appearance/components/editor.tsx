"use client";
import { useDirOf } from "@/components/lang-context";
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Eye, EyeOff, Monitor, MousePointerClick, Plus, Smartphone, Tablet, Trash2, AlertTriangle, CheckCircle2, RotateCcw, Palette, PanelTop, Megaphone, ImageIcon, LayoutGrid, ListOrdered, ShieldCheck, PanelBottom } from "lucide-react";
import { DICT, type DictKey } from "@/lib/dict";
import { BRAND } from "@/lib/brand";
import { AdminForm } from "@/features/admin/components/admin-form";
import { MediaImageInput } from "@/features/media/image-input";
import { Panel } from "@/features/admin/components/ui";
import { contrastRatio, isHex, onColor } from "@/lib/color";
import { ALL_LATIN_FONTS, ARABIC_FONTS } from "@/lib/fonts";
import { BACKGROUND, CASE, DEFAULT_EXTRA, ROUNDNESS, TEXT_SIZE, WIDTH, type Extra } from "@/lib/appearance-extra";
import { FontPicker } from "./font-picker";
import Link from "next/link";
import type { I18n, Lang } from "@/lib/i18n-core";
import type { FooterLink, HeroSlide, HomeSection, HowStep, TitledSection, TrustBadge } from "@/lib/settings";
import { saveAppearance } from "../actions";
import { FONT_PAIRS, PALETTES } from "../presets";
import { StorePreview, type AppearanceState, type Device, type PreviewData } from "./preview";
import { SubmitButton } from "@/components/ui/submit";
import { useAdminLangs, LangTabs } from "@/features/admin/components/lang-tabs";
import { Select } from "@/components/ui/select";
import { ColorSwatch } from "@/components/ui/color-swatch";

const ALL_TABS = [["branding", "Branding", Palette], ["header", "Header", PanelTop], ["announcement", "Announce", Megaphone], ["hero", "Hero", ImageIcon], ["home", "Homepage", LayoutGrid], ["how", "How it works", ListOrdered], ["trust", "Trust", ShieldCheck], ["footer", "Footer", PanelBottom]] as const;
const TABS = ALL_TABS.filter(([id]) => id !== "how" || BRAND.home.how);
type TabId = (typeof ALL_TABS)[number][0];
const SECTION_NAME: Record<HomeSection["id"], string> = { hero: "Hero slider", trust: "Trust badges", categories: "Categories", featured: "Featured products", banner: "Promo banner", bestsellers: "Best sellers", reviews: "Customer reviews" };
const TITLED: [TitledSection, string, DictKey][] = [["categories", "Categories", "home.categories"], ["featured", "Featured products", "home.featured"], ["bestsellers", "Best sellers", "home.bestsellers"], ["reviews", "Customer reviews", "home.reviews"]];
const SOCIALS: [keyof AppearanceState["social"], string, string][] = [["instagram", "Instagram", "https://instagram.com/…"], ["facebook", "Facebook", "https://facebook.com/…"], ["tiktok", "TikTok", "https://tiktok.com/@…"], ["snapchat", "Snapchat", "https://snapchat.com/add/…"], ["youtube", "YouTube", "https://youtube.com/@…"], ["x", "X (Twitter)", "https://x.com/…"], ["whatsappChannel", "WhatsApp channel", "https://whatsapp.com/channel/…"]];
/** Built-in wording for a dictionary key, shown as the placeholder of a custom text field. */
const dflt = (key: DictKey) => (l: Lang) => (DICT[l in DICT ? l : "en"] ?? DICT.en)[key] ?? "";
const ICON_OPTIONS: TrustBadge["icon"][] = ["cod", "returns", "delivery", "secure", "support", "quality"];

const LangCtx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: "fr", setLang: () => {} });

/** One translated text field: a language tab bar (shared with the live preview) and the field for the chosen language. */
function LangInputs({ label, value, onChange, textarea, rows = 2, max, ph }: { label: string; value: I18n; onChange: (v: I18n) => void; textarea?: boolean; rows?: number; max?: number; ph?: (l: Lang) => string }) {
  const { lang, setLang } = useContext(LangCtx);
  const id = useId();
  const ADMIN_LANGS = useAdminLangs();
  const dir = useDirOf(lang);
  const filled = Object.fromEntries(ADMIN_LANGS.map((l) => [l.id, !!value[l.id]?.trim()])) as Record<Lang, boolean>;
  const props = { value: value[lang] ?? "", maxLength: max, placeholder: ph?.(lang), dir, lang, className: "field", "aria-label": `${label} (${lang})`, onChange: (e: { target: { value: string } }) => onChange({ ...value, [lang]: e.target.value }) };
  return (
    <fieldset>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2"><legend className="label !mb-0">{label}</legend><LangTabs active={lang} onChange={setLang} filled={filled} idPrefix={id} /></div>
      {textarea ? <textarea rows={rows} {...props} /> : <input {...props} />}
    </fieldset>
  );
}

function ImageInput({ label, value, onChange, hint }: { label: string; value: string; onChange: (k: string) => void; hint?: string }) {
  return <MediaImageInput label={label} value={value} onChange={onChange} hint={hint} />;
}

function ColorInput({ label, value, onChange, against, hint }: { label: string; value: string; onChange: (v: string) => void; against: "text-on" | "white-on"; hint?: string }) {
  const valid = isHex(value);
  const id = useId();
  const ratio = !valid ? 0 : against === "text-on" ? contrastRatio(value, onColor(value)) : contrastRatio(value, "#ffffff");
  const pass = ratio >= 4.5;
  return (
    <div className="rounded-2xl border border-line bg-surface p-3">
      <label className="label" htmlFor={id}>{label}</label>
      <div className="flex items-center gap-2">
        <ColorSwatch label={`${label} picker`} value={valid ? value : "#000000"} onChange={onChange} />
        <input id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!valid} maxLength={7} dir="ltr" className="field num min-w-0 flex-1 uppercase" />
      </div>
      {!valid ? <p className="err">Use a hex color like #0F766E</p> : (
        <p className={`mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-semibold ${pass ? "text-ok" : "text-danger"}`}>
          {pass ? <CheckCircle2 className="size-3.5" aria-hidden /> : <AlertTriangle className="size-3.5" aria-hidden />}
          <span>{against === "text-on" ? "Button text" : "White text"} contrast <span className="num">{ratio.toFixed(1)}:1</span> — {pass ? "readable" : "too low, hard to read"}</span>
        </p>
      )}
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

/** A row of exclusive choices as buttons. */
function Choice<T extends string>({ label, value, onChange, options, names }: { label: string; value: T; onChange: (v: T) => void; options: readonly T[]; names: Record<T, string> }) {
  return (
    <fieldset><legend className="label">{label}</legend>
      <div className="flex flex-wrap gap-1.5">{options.map((o) => (
        <button key={o} type="button" aria-pressed={value === o} onClick={() => onChange(o)} className={`rounded-xl border px-3 py-1.5 text-sm font-bold transition ${value === o ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface hover:border-ink/40"}`}>{names[o]}</button>
      ))}</div>
    </fieldset>
  );
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl p-2 hover:bg-sunken">
      <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--brand)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="min-w-0"><span className="block font-semibold">{label}</span>{hint && <span className="block text-xs text-muted">{hint}</span>}</span>
    </label>
  );
}

const IconBtn = ({ label, onClick, disabled, children, danger }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode; danger?: boolean }) => (
  <button type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label} className={`btn btn-ghost btn-sm !min-h-10 !w-10 !p-0 ${danger ? "text-danger" : ""}`}>{children}</button>
);
/** JSON with sorted keys, so a saved value that comes back with its keys in another order does not count as a change. */
const stable = (x: unknown): string => JSON.stringify(x, (_, val: unknown) => (val && typeof val === "object" && !Array.isArray(val) ? Object.fromEntries(Object.entries(val).sort(([a], [b]) => a.localeCompare(b))) : val));
function move<T>(arr: T[], i: number, d: -1 | 1): T[] {
  const j = i + d; if (j < 0 || j >= arr.length) return arr;
  const c = [...arr]; [c[i], c[j]] = [c[j]!, c[i]!]; return c;
}

export function AppearanceEditor({ initial, original, data, defaultLang }: { initial: AppearanceState; original: AppearanceState["branding"]; data: PreviewData; defaultLang: Lang }) {
  const [v, setV] = useState<AppearanceState>(initial);
  const [tab, setTab] = useState<TabId>("branding");
  const [lang, setLang] = useState<Lang>(defaultLang);
  const [slide, setSlide] = useState(0);
  const [device, setDevice] = useState<Device>("desktop");
  const [region, setRegion] = useState("");
  const dirty = stable(v) !== stable(initial);
  const initialRef = useRef(initial);
  // After a successful save the server re-sends `initial`; keep our edits and just track the new baseline.
  useEffect(() => { initialRef.current = initial; }, [initial]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        document.querySelector<HTMLFormElement>("form:has(input[name=payload])")?.requestSubmit();
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onLeave);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("beforeunload", onLeave); };
  }, [dirty]);
  const set = <K extends keyof AppearanceState>(k: K, val: AppearanceState[K]) => setV((x) => ({ ...x, [k]: val }));
  const setBrand = (p: Partial<AppearanceState["branding"]>) => set("branding", { ...v.branding, ...p });
  const slides = v.hero.slides;
  const setSlides = (s: HeroSlide[]) => set("hero", { slides: s });
  const patchSlide = (i: number, p: Partial<HeroSlide>) => setSlides(slides.map((x, k) => (k === i ? { ...x, ...p } : x)));

  const REGION_TAB: Record<string, TabId> = { branding: "branding", header: "header", hero: "hero", trust: "trust", footer: "footer", announcement: "announcement", how: "how", banner: "home", categories: "home", featured: "home", bestsellers: "home", reviews: "home" };
  const pick = (id: string) => { setRegion(id); const t = REGION_TAB[id]; if (t) setTab(t); if (id === "banner") requestAnimationFrame(() => document.getElementById("banner-panel")?.scrollIntoView({ block: "start", behavior: "smooth" })); };
  const frameW = device === "mobile" ? 390 : device === "tablet" ? 820 : 1280;
  const canvas = <StorePreview v={v} data={data} lang={lang} slide={slide} width={frameW} edit={{ selected: region, select: pick, change: setV }} />;
  const panel = (id: TabId, children: ReactNode) => <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} hidden={tab !== id} className="space-y-5">{children}</div>;
  const setExtra = (p: Partial<Extra>) => set("extra", { ...v.extra, ...p });

  return (
    <LangCtx.Provider value={{ lang, setLang }}>
    <AdminForm action={saveAppearance} hideSubmit className="flex h-dvh flex-col">
      <input type="hidden" name="payload" value={JSON.stringify(v)} />
      {/* studio bar */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-surface px-4 py-2.5">
        <Link href="/admin" className="btn btn-ghost btn-sm -ms-2 gap-1.5" aria-label="Back to admin"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />Admin</Link>
        <b className="display hidden text-base sm:block">Appearance</b>
        <div className="flex items-center gap-2">
          <LangTabs active={lang} onChange={setLang} filled={{ fr: true, ar: true, en: true }} idPrefix="studio" />
        </div>
        <div className="inline-flex gap-0.5 rounded-xl border border-line bg-sunken p-0.5" role="group" aria-label="Preview device">
          {([["mobile", Smartphone, "Phone"], ["tablet", Tablet, "Tablet"], ["desktop", Monitor, "Desktop"]] as const).map(([d, I, l]) => (
            <button key={d} type="button" aria-pressed={device === d} onClick={() => setDevice(d)} title={l} aria-label={l} className={`grid size-8 place-items-center rounded-[0.65rem] transition ${device === d ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"}`}><I className="size-4" aria-hidden /></button>
          ))}
        </div>
        {slides.length > 1 && <div className="flex items-center gap-1 text-xs"><span className="font-bold text-muted">Slide</span>{slides.map((_, i) => <button key={i} type="button" onClick={() => { setSlide(i); pick("hero"); }} aria-pressed={slide === i} aria-label={`Slide ${i + 1}`} className={`size-7 rounded-full border text-xs font-bold ${slide === i ? "border-brand bg-brand text-brand-ink" : "border-line"}`}>{i + 1}</button>)}</div>}
        <div className="ms-auto flex flex-wrap items-center gap-2">
          {dirty && <><span className="text-sm font-semibold text-danger" role="status">Unsaved changes</span><button type="button" className="btn btn-ghost btn-sm" onClick={() => { setV(initialRef.current); setSlide(0); }}><RotateCcw className="size-4" aria-hidden />Discard</button></>}
          <a className="btn btn-outline btn-sm" href="/" target="_blank" rel="noopener noreferrer"><Eye className="size-4" aria-hidden />View store</a>
          <SubmitButton pendingText="Saving…"><span title="Ctrl/⌘ + S">Save appearance</span></SubmitButton>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[26rem_minmax(0,1fr)] lg:overflow-hidden">
        <div className="min-w-0 space-y-4 border-line bg-bg p-4 lg:min-h-0 lg:overflow-y-auto lg:border-e lg:p-5">
          <div role="tablist" aria-label="Appearance sections" className="sticky top-0 z-10 -mx-1 grid grid-cols-4 gap-1.5 rounded-2xl border border-line bg-bg/95 p-1.5 shadow-sm backdrop-blur">
            {TABS.map(([id, label, Icon]) => (
              <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls={`panel-${id}`} tabIndex={tab === id ? 0 : -1}
                onKeyDown={(e) => { const i = TABS.findIndex((x) => x[0] === id); const n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : -1; if (n >= 0) { e.preventDefault(); const t = TABS[(n + TABS.length) % TABS.length]![0]; setTab(t); document.getElementById(`tab-${t}`)?.focus(); } }}
                onClick={() => { setTab(id); setRegion(id === "home" ? "" : id); }}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-bold leading-tight transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand ${tab === id ? "bg-brand text-brand-ink shadow-sm" : "text-muted hover:bg-sunken hover:text-ink"}`}>
                <Icon className="size-[18px]" aria-hidden /><span className="text-center">{label}</span>
              </button>
            ))}
          </div>

          {panel("branding", <>
            <Panel title="Quick styles" actions={<button type="button" className="btn btn-ghost btn-sm" onClick={() => setBrand({ primary: original.primary, secondary: original.secondary, accent: original.accent, buttonStyle: original.buttonStyle, fontLatin: original.fontLatin, fontArabic: original.fontArabic })}><RotateCcw className="size-4" aria-hidden />Original look</button>}>
              <p className="mb-3 text-sm text-muted">Pick a palette or font pairing, then fine-tune below. The preview updates instantly — nothing is saved until you press Save.</p>
              <p className="label">Colour palettes</p>
              <ul className="mb-4 flex flex-wrap gap-2">{PALETTES.map((p) => {
                const on = v.branding.primary.toLowerCase() === p.primary && v.branding.secondary.toLowerCase() === p.secondary && v.branding.accent.toLowerCase() === p.accent;
                return (<li key={p.name}><button type="button" aria-pressed={on} onClick={() => setBrand({ primary: p.primary, secondary: p.secondary, accent: p.accent, ...(p.buttonStyle ? { buttonStyle: p.buttonStyle } : {}) })} className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-bold ${on ? "border-brand bg-brand-soft text-brand" : "border-line hover:border-ink/40"}`}>
                  <span className="flex -space-x-1.5 rtl:space-x-reverse" aria-hidden>{[p.primary, p.secondary, p.accent].map((c) => <span key={c} className="size-4 rounded-full border border-white/70" style={{ background: c }} />)}</span>{p.name}</button></li>);
              })}</ul>
              <p className="label">Font pairings</p>
              <ul className="flex flex-wrap gap-2">{FONT_PAIRS.map((f) => {
                const on = v.branding.fontLatin === f.latin && v.branding.fontArabic === f.arabic;
                return (<li key={f.name}><button type="button" aria-pressed={on} onClick={() => setBrand({ fontLatin: f.latin, fontArabic: f.arabic })} className={`rounded-full border px-3 py-1.5 text-sm font-bold ${on ? "border-brand bg-brand-soft text-brand" : "border-line hover:border-ink/40"}`}>{f.name}<span className="ms-1.5 font-normal text-muted">{f.latin}</span></button></li>);
              })}</ul>
            </Panel>
            <Panel title="Logo & icon">
              <div className="space-y-5">
                <ImageInput label="Logo" value={v.branding.logo} onChange={(k) => setBrand({ logo: k })} hint="Shown in the header. Transparent PNG/WebP works best." />
                <ImageInput label="Favicon" value={v.branding.favicon} onChange={(k) => setBrand({ favicon: k })} hint="Square image, at least 64×64." />
              </div>
            </Panel>
            <Panel title="Colors">
              <div className="grid gap-3">
                <ColorInput label="Primary" value={v.branding.primary} onChange={(c) => setBrand({ primary: c })} against="text-on" hint="Buttons, links, highlights." />
                <ColorInput label="Secondary" value={v.branding.secondary} onChange={(c) => setBrand({ secondary: c })} against="white-on" hint="Announcement bar & footer (white text)." />
                <ColorInput label="Accent" value={v.branding.accent} onChange={(c) => setBrand({ accent: c })} against="text-on" hint="Call-to-action buttons." />
              </div>
            </Panel>
            <Panel title="Buttons & fonts">
              <fieldset><legend className="label">Button style</legend>
                <div className="flex flex-wrap gap-2">{(["rounded", "pill", "square"] as const).map((s) => (
                  <label key={s} className={`flex min-h-11 cursor-pointer items-center gap-2 border px-4 text-sm font-bold capitalize focus-within:outline focus-within:outline-2 focus-within:outline-brand ${v.branding.buttonStyle === s ? "border-brand bg-brand-soft" : "border-line"} ${s === "pill" ? "rounded-full" : s === "square" ? "rounded" : "rounded-xl"}`}>
                    <input type="radio" name="buttonStyle-ui" className="sr-only" checked={v.branding.buttonStyle === s} onChange={() => setBrand({ buttonStyle: s })} />{s}</label>
                ))}</div></fieldset>
              <div className="mt-5 space-y-5">
                <FontPicker label="Latin font (FR / EN)" value={v.branding.fontLatin} fonts={ALL_LATIN_FONTS} onChange={(f) => setBrand({ fontLatin: f })} />
                <FontPicker label="Arabic font" value={v.branding.fontArabic} fonts={ARABIC_FONTS} onChange={(f) => setBrand({ fontArabic: f })} sample="أهلاً بكم — توصيل سريع والدفع عند الاستلام" />
              </div>
            </Panel>
            <Panel title="Look & feel">
              <p className="mb-4 text-sm text-muted">Fine-tune the whole storefront. “Theme default” keeps the design as your theme ships it.</p>
              <div className="space-y-5">
                <Choice label="Corner roundness" value={v.extra.roundness} onChange={(x) => setExtra({ roundness: x })} options={ROUNDNESS} names={{ theme: "Theme default", sharp: "Sharp", soft: "Soft", round: "Very round" }} />
                <Choice label="Text size" value={v.extra.textSize} onChange={(x) => setExtra({ textSize: x })} options={TEXT_SIZE} names={{ theme: "Default", small: "Smaller", large: "Larger" }} />
                <Choice label="Page width" value={v.extra.width} onChange={(x) => setExtra({ width: x })} options={WIDTH} names={{ theme: "Default", narrow: "Narrow", wide: "Wide" }} />
                <div>
                  <Choice label="Page background" value={v.extra.background} onChange={(x) => setExtra({ background: x })} options={BACKGROUND} names={{ theme: "Theme default", white: "White", warm: "Warm", cool: "Cool", custom: "Custom" }} />
                  {v.extra.background === "custom" && <div className="mt-2"><ColorInput label="Background colour" value={v.extra.bgCustom} onChange={(c) => setExtra({ bgCustom: c })} against="white-on" /></div>}
                </div>
                <Choice label="Headings" value={v.extra.headingCase} onChange={(x) => setExtra({ headingCase: x })} options={CASE} names={{ theme: "Theme default", normal: "Normal", upper: "UPPERCASE" }} />
                <Choice label="Buttons" value={v.extra.buttonCase} onChange={(x) => setExtra({ buttonCase: x })} options={CASE} names={{ theme: "Theme default", normal: "Normal", upper: "UPPERCASE" }} />
              </div>
              <button type="button" className="btn btn-ghost btn-sm mt-4" onClick={() => set("extra", DEFAULT_EXTRA)}><RotateCcw className="size-4" aria-hidden />Reset look & feel</button>
            </Panel>
          </>)}

          {panel("hero", <>
            <div className="flex items-center justify-between gap-3"><p className="text-sm text-muted">{slides.length ? `${slides.length} slide${slides.length > 1 ? "s" : ""}` : "No slides — the storefront shows a simple brand banner."}</p>
              <button type="button" className="btn btn-outline btn-sm" disabled={slides.length >= 10} onClick={() => { setSlides([...slides, { image: "", title: {}, sub: {}, cta: {}, href: "/shop" }]); setSlide(slides.length); }}><Plus className="size-4" aria-hidden />Add slide</button></div>
            {slides.map((sl, i) => (
              <Panel key={i} title={`Slide ${i + 1}`} actions={<div className="flex items-center">
                <IconBtn label="Move up" disabled={i === 0} onClick={() => { setSlides(move(slides, i, -1)); setSlide(i - 1); }}><ArrowUp className="size-4" /></IconBtn>
                <IconBtn label="Move down" disabled={i === slides.length - 1} onClick={() => { setSlides(move(slides, i, 1)); setSlide(i + 1); }}><ArrowDown className="size-4" /></IconBtn>
                <IconBtn label="Remove slide" danger onClick={() => { setSlides(slides.filter((_, k) => k !== i)); setSlide(0); }}><Trash2 className="size-4" /></IconBtn></div>}>
                <div className="space-y-4" onFocusCapture={() => setSlide(i)}>
                  <ImageInput label="Image" value={sl.image} onChange={(k) => patchSlide(i, { image: k })} hint="Wide, 1600×900 recommended — keep the subject near the centre, text sits on top. Most layouts crop to the container." />
                  <LangInputs label="Title" value={sl.title} onChange={(t) => patchSlide(i, { title: t })} max={160} />
                  <LangInputs label="Subtitle" value={sl.sub} onChange={(t) => patchSlide(i, { sub: t })} max={300} />
                  <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] gap-4">
                    <div className="min-w-0 space-y-3"><LangInputs label="Button text" value={sl.cta} onChange={(t) => patchSlide(i, { cta: t })} max={60} />
                      <div><label className="label" htmlFor={`href-${i}`}>Button link</label><input id={`href-${i}`} className="field" dir="ltr" value={sl.href} onChange={(e) => patchSlide(i, { href: e.target.value })} placeholder="/shop" /></div></div>
                    <div className="min-w-0 space-y-3"><LangInputs label="Second button (optional)" value={sl.cta2 ?? {}} onChange={(t) => patchSlide(i, { cta2: t })} max={60} />
                      <div><label className="label" htmlFor={`href2-${i}`}>Second button link</label><input id={`href2-${i}`} className="field" dir="ltr" value={sl.href2 ?? ""} onChange={(e) => patchSlide(i, { href2: e.target.value })} placeholder="/category/…" /></div></div>
                  </div>
                </div>
              </Panel>
            ))}
          </>)}

          {panel("home", <>
            <Panel title="Section order">
              <p className="mb-3 text-sm text-muted">Reorder and show or hide the sections of the homepage.</p>
              <ol className="space-y-2">{v.home.sections.map((s, i) => (
                <li key={s.id} className={`flex items-center gap-2 rounded-xl border border-line bg-surface p-2 ${s.visible ? "" : "opacity-60"}`}>
                  <span className="num grid size-7 place-items-center rounded-full bg-sunken text-xs font-bold">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate font-semibold">{SECTION_NAME[s.id]}</span>
                  <IconBtn label={`${s.visible ? "Hide" : "Show"} ${SECTION_NAME[s.id]}`} onClick={() => set("home", { ...v.home, sections: v.home.sections.map((x) => (x.id === s.id ? { ...x, visible: !x.visible } : x)) })}>{s.visible ? <Eye className="size-4" /> : <EyeOff className="size-4" />}</IconBtn>
                  <IconBtn label={`Move ${SECTION_NAME[s.id]} up`} disabled={i === 0} onClick={() => set("home", { ...v.home, sections: move(v.home.sections, i, -1) })}><ArrowUp className="size-4" /></IconBtn>
                  <IconBtn label={`Move ${SECTION_NAME[s.id]} down`} disabled={i === v.home.sections.length - 1} onClick={() => set("home", { ...v.home, sections: move(v.home.sections, i, 1) })}><ArrowDown className="size-4" /></IconBtn>
                </li>
              ))}</ol>
            </Panel>
            <Panel title="Section titles">
              <p className="mb-4 text-sm text-muted">Rename the headings of the homepage sections. Leave a language empty to keep the built-in wording.</p>
              <div className="space-y-5">{TITLED.map(([id, name, key]) => (
                <LangInputs key={id} label={name} value={v.home.titles[id] ?? {}} ph={dflt(key)} max={80} onChange={(t) => set("home", { ...v.home, titles: { ...v.home.titles, [id]: t } })} />
              ))}</div>
            </Panel>
            <Panel title="Promo banner" id="banner-panel">
              <div className="space-y-4">
                <ImageInput label="Banner image" value={v.home.banner.image} onChange={(k) => set("home", { ...v.home, banner: { ...v.home.banner, image: k } })} hint="Wide image (16:6). The banner section must be visible and have an image to appear." />
                <LangInputs label="Title" value={v.home.banner.title} onChange={(t) => set("home", { ...v.home, banner: { ...v.home.banner, title: t } })} max={160} />
                <LangInputs label="Subtitle" value={v.home.banner.sub} onChange={(t) => set("home", { ...v.home, banner: { ...v.home.banner, sub: t } })} max={300} />
                <div><label className="label" htmlFor="banner-href">Link</label><input id="banner-href" className="field" dir="ltr" value={v.home.banner.href} onChange={(e) => set("home", { ...v.home, banner: { ...v.home.banner, href: e.target.value } })} placeholder="/shop" /></div>
              </div>
            </Panel>
          </>)}

          {panel("header", <Panel title="Header">
            <p className="mb-3 text-sm text-muted">Choose what the storefront header shows. The logo and colours are in Branding; phone numbers and WhatsApp are in Settings.</p>
            <div className="space-y-1">
              {BRAND.header.utilityBar && <Toggle label="Top utility bar" hint="The dark strip with the announcement. Language and theme switchers move next to the search when hidden." checked={v.header.utilityBar} onChange={(x) => set("header", { ...v.header, utilityBar: x })} />}
              {BRAND.header.phone && <Toggle label="Phone number in the header" checked={v.header.phone} onChange={(x) => set("header", { ...v.header, phone: x })} />}
              <Toggle label="“Track my order” link" checked={v.header.track} onChange={(x) => set("header", { ...v.header, track: x })} />
              <Toggle label="Category links in the header" hint="The category menu on wider screens." checked={v.header.categoryNav} onChange={(x) => set("header", { ...v.header, categoryNav: x })} />
              {BRAND.header.searchCategories && <Toggle label="Category dropdown in search" checked={v.header.searchCategories} onChange={(x) => set("header", { ...v.header, searchCategories: x })} />}
            </div>
          </Panel>)}

          {panel("announcement", <Panel title="Announcement bar">
            <label className="mb-4 flex min-h-11 cursor-pointer items-center gap-3 font-semibold"><input type="checkbox" className="size-5 accent-[var(--brand)]" checked={v.announcement.enabled} onChange={(e) => set("announcement", { ...v.announcement, enabled: e.target.checked })} />Show the announcement bar</label>
            <div className="space-y-4"><LangInputs label="Text" value={v.announcement.text} onChange={(t) => set("announcement", { ...v.announcement, text: t })} max={200} />
              <div><label className="label" htmlFor="ann-href">Link (optional)</label><input id="ann-href" className="field" dir="ltr" value={v.announcement.href} onChange={(e) => set("announcement", { ...v.announcement, href: e.target.value })} placeholder="/shop" /></div></div>
          </Panel>)}

          {panel("footer", <>
            <Panel title="Footer text"><LangInputs label="Text under the store name" value={v.footer.text} onChange={(t) => set("footer", { ...v.footer, text: t })} textarea rows={3} max={1000} /></Panel>
            <Panel title="Footer columns">
              <div className="space-y-1">
                {BRAND.footer.categories && <Toggle label="Categories column" checked={v.footer.showCategories} onChange={(x) => set("footer", { ...v.footer, showCategories: x })} />}
                <Toggle label="Information column" hint="Your pages, extra links and “Track my order”." checked={v.footer.showPages} onChange={(x) => set("footer", { ...v.footer, showPages: x })} />
                <Toggle label="Contact column" checked={v.footer.showContact} onChange={(x) => set("footer", { ...v.footer, showContact: x })} />
                <Toggle label="Social icons" checked={v.footer.showSocial} onChange={(x) => set("footer", { ...v.footer, showSocial: x })} />
                {BRAND.footer.backToTop && <Toggle label="Back-to-top link" checked={v.footer.showBackToTop} onChange={(x) => set("footer", { ...v.footer, showBackToTop: x })} />}
              </div>
              <div className="mt-4 space-y-5">
                {BRAND.footer.categories && <LangInputs label="Categories column title" value={v.footer.categoriesTitle} ph={dflt("shop.category")} max={60} onChange={(t) => set("footer", { ...v.footer, categoriesTitle: t })} />}
                <LangInputs label="Information column title" value={v.footer.pagesTitle} ph={dflt("footer.pages")} max={60} onChange={(t) => set("footer", { ...v.footer, pagesTitle: t })} />
                <LangInputs label="Contact column title" value={v.footer.contactTitle} ph={dflt("footer.contact")} max={60} onChange={(t) => set("footer", { ...v.footer, contactTitle: t })} />
                <LangInputs label="Copyright line" value={v.footer.copyright} max={200} onChange={(t) => set("footer", { ...v.footer, copyright: t })} ph={() => "© 2026 Your store. All rights reserved."} />
              </div>
            </Panel>
            <div className="flex items-center justify-between gap-3"><p className="text-sm text-muted">Extra links in the Information column.</p>
              <button type="button" className="btn btn-outline btn-sm" disabled={v.footer.links.length >= 10} onClick={() => set("footer", { ...v.footer, links: [...v.footer.links, { label: {}, href: "" }] })}><Plus className="size-4" aria-hidden />Add link</button></div>
            {v.footer.links.map((l: FooterLink, i) => {
              const setLinks = (links: FooterLink[]) => set("footer", { ...v.footer, links });
              return (
                <Panel key={i} title={`Link ${i + 1}`} actions={<div className="flex items-center">
                  <IconBtn label="Move up" disabled={i === 0} onClick={() => setLinks(move(v.footer.links, i, -1))}><ArrowUp className="size-4" /></IconBtn>
                  <IconBtn label="Move down" disabled={i === v.footer.links.length - 1} onClick={() => setLinks(move(v.footer.links, i, 1))}><ArrowDown className="size-4" /></IconBtn>
                  <IconBtn label="Remove link" danger onClick={() => setLinks(v.footer.links.filter((_, k) => k !== i))}><Trash2 className="size-4" /></IconBtn></div>}>
                  <div className="space-y-4">
                    <LangInputs label="Label" value={l.label} max={60} onChange={(t) => setLinks(v.footer.links.map((x, k) => (k === i ? { ...x, label: t } : x)))} />
                    <div><label className="label" htmlFor={`fl-${i}`}>Link</label><input id={`fl-${i}`} className="field" dir="ltr" value={l.href} placeholder="/page/shipping or https://…" onChange={(e) => setLinks(v.footer.links.map((x, k) => (k === i ? { ...x, href: e.target.value } : x)))} /></div>
                  </div>
                </Panel>
              );
            })}
            <Panel title="Contact details">
              <p className="mb-4 text-sm text-muted">Shown in the footer contact column. Phone numbers and WhatsApp are edited in Settings.</p>
              <div className="space-y-5">
                <div><label className="label" htmlFor="ct-email">Email</label><input id="ct-email" type="email" className="field" dir="ltr" value={v.contact.email} onChange={(e) => set("contact", { ...v.contact, email: e.target.value })} placeholder="hello@yourstore.com" /></div>
                <LangInputs label="Address" value={v.contact.address} max={300} onChange={(t) => set("contact", { ...v.contact, address: t })} />
                <LangInputs label="Working hours" value={v.contact.hours} max={300} onChange={(t) => set("contact", { ...v.contact, hours: t })} />
              </div>
            </Panel>
            <Panel title="Social links">
              <p className="mb-4 text-sm text-muted">Icons appear in the footer for every link you fill in.</p>
              <div className="grid gap-4 sm:grid-cols-2">{SOCIALS.map(([k, name, ph]) => (
                <div key={k}><label className="label" htmlFor={`so-${k}`}>{name}</label><input id={`so-${k}`} className="field" dir="ltr" inputMode="url" value={v.social[k]} placeholder={ph} onChange={(e) => set("social", { ...v.social, [k]: e.target.value })} /></div>
              ))}</div>
            </Panel>
          </>)}

          {panel("how", <>
            <Panel title="How it works">
              <p className="mb-3 text-sm text-muted">A three-step explainer shown on the homepage for cash-on-delivery stores.</p>
              <Toggle label="Show “How it works”" checked={v.home.how.visible} onChange={(x) => set("home", { ...v.home, how: { ...v.home.how, visible: x } })} />
              <div className="mt-3"><LangInputs label="Section title" value={v.home.how.title} ph={dflt("how.title")} max={80} onChange={(t) => set("home", { ...v.home, how: { ...v.home.how, title: t } })} /></div>
            </Panel>
            {([["how.s1", "how.s1d"], ["how.s2", "how.s2d"], ["how.s3", "how.s3d"]] as const).map(([tk, dk], i) => {
              const step: HowStep = v.home.how.steps[i] ?? { title: {}, text: {} };
              const patch = (p: Partial<HowStep>) => set("home", { ...v.home, how: { ...v.home.how, steps: [0, 1, 2].map((k) => (k === i ? { ...step, ...p } : v.home.how.steps[k] ?? { title: {}, text: {} })) } });
              return (
                <Panel key={i} title={`Step ${i + 1}`}>
                  <div className="space-y-4">
                    <LangInputs label="Title" value={step.title} ph={dflt(tk)} max={80} onChange={(t) => patch({ title: t })} />
                    <LangInputs label="Text" value={step.text} ph={dflt(dk)} max={200} textarea onChange={(t) => patch({ text: t })} />
                  </div>
                </Panel>
              );
            })}
          </>)}

          {panel("trust", <>
            <div className="flex items-center justify-between gap-3"><p className="text-sm text-muted">Short reassurance points shown on the homepage.</p>
              <button type="button" className="btn btn-outline btn-sm" disabled={v.trust.length >= 8} onClick={() => set("trust", [...v.trust, { icon: "quality", title: {}, text: {} }])}><Plus className="size-4" aria-hidden />Add badge</button></div>
            {v.trust.map((b, i) => (
              <Panel key={i} title={`Badge ${i + 1}`} actions={<div className="flex items-center">
                <IconBtn label="Move up" disabled={i === 0} onClick={() => set("trust", move(v.trust, i, -1))}><ArrowUp className="size-4" /></IconBtn>
                <IconBtn label="Move down" disabled={i === v.trust.length - 1} onClick={() => set("trust", move(v.trust, i, 1))}><ArrowDown className="size-4" /></IconBtn>
                <IconBtn label="Remove badge" danger onClick={() => set("trust", v.trust.filter((_, k) => k !== i))}><Trash2 className="size-4" /></IconBtn></div>}>
                <div className="space-y-4">
                  <div className="max-w-xs"><label className="label" htmlFor={`ti-${i}`}>Icon</label><Select id={`ti-${i}`} className="field" value={b.icon} onChange={(e) => set("trust", v.trust.map((x, k) => (k === i ? { ...x, icon: e.target.value as TrustBadge["icon"] } : x)))}>{ICON_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}</Select></div>
                  <LangInputs label="Title" value={b.title} max={60} onChange={(t) => set("trust", v.trust.map((x, k) => (k === i ? { ...x, title: t } : x)))} />
                  <LangInputs label="Text" value={b.text} max={160} onChange={(t) => set("trust", v.trust.map((x, k) => (k === i ? { ...x, text: t } : x)))} />
                </div>
              </Panel>
            ))}
          </>)}
        </div>

        <section aria-label="Live preview" className="min-h-[70dvh] min-w-0 bg-sunken lg:min-h-0 lg:overflow-hidden">
          <div className="flex h-full flex-col">
            <p className="flex items-center gap-2 border-b border-line bg-surface px-3 py-2 text-xs text-muted"><MousePointerClick className="size-4 shrink-0" aria-hidden /><span>This is your real storefront. Click any part to jump to its settings; hidden sections show faded.</span></p>
            {canvas}
          </div>
        </section>
      </div>
    </AdminForm>
    </LangCtx.Provider>
  );
}
