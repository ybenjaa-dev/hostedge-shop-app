"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowUp, Eye, EyeOff } from "lucide-react";
import { useDirOf } from "@/components/lang-context";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { HomeView, type HomeData, type HomeWrap } from "@/features/catalog/components/home-view";
import { DICT, makeT } from "@/lib/dict";
import { extraCss, type Extra } from "@/lib/appearance-extra";
import { googleFontsUrl } from "@/lib/fonts";
import { onColor } from "@/lib/color";
import { BRAND } from "@/lib/brand";
import { footerCss, footerSettings, headerCss, ownerFooterText } from "@/features/storefront/owner-settings";
import { FooterExtras } from "@/features/storefront/theme-extras";
import type { I18n, Lang } from "@/lib/i18n-core";
import type { Settings } from "@/lib/settings";
import { useBrandFonts } from "./font-picker";

export type AppearanceState = Pick<Settings, "branding" | "hero" | "home" | "announcement" | "footer" | "trust" | "header" | "social"> & {
  extra: Extra;
  contact: { email: string; address: I18n; hours: I18n };
};
export type Device = "mobile" | "tablet" | "desktop";

/** Everything the preview needs from the database. `base` is the saved settings; the draft is laid over it. */
export type PreviewData = HomeData & { base: Settings; pages: { slug: string; title: string }[] };

/** Click-to-edit wiring from the Appearance studio. */
export type PreviewEdit = { selected: string; select: (id: string) => void; change: (next: AppearanceState) => void };

const LABELS: Record<string, string> = {
  header: "Header", announcement: "Announcement", branding: "Logo & colors", hero: "Hero", trust: "Trust badges", categories: "Categories", featured: "Featured",
  banner: "Promo banner", bestsellers: "Best sellers", reviews: "Reviews", how: "How it works", footer: "Footer",
};

const ok = (c: string, d: string) => (/^#[0-9a-fA-F]{6}$/.test(c) ? c : d);
const HEAD_LINK = 'link[rel="stylesheet"]:not([data-studio-font])';

/** Same variables the storefront's root layout sets, so the preview paints exactly like the live site. */
function brandCss(b: AppearanceState["branding"], rtl: boolean): string {
  const brand = ok(b.primary, "#d9480f"), accent = ok(b.accent, "#ffb703"), secondary = ok(b.secondary, "#232f3e");
  const radius = b.buttonStyle === "pill" ? "9999px" : b.buttonStyle === "square" ? "0.25rem" : "0.75rem";
  const font = rtl ? b.fontArabic : b.fontLatin;
  return `:root:root{--brand:${brand};--brand-ink:${onColor(brand)};--secondary:${secondary};--accent:${accent};--accent-ink:${onColor(accent)};--btn-radius:${radius};--font-body:'${b.fontLatin}';--font-body-ar:'${b.fontArabic}';--font-display:'${font}';--font-heading:'${font}'}`;
}

/** Outlines and labels for the click-to-select regions. Lives inside the preview document only. */
function studioCss(selected: string): string {
  const h = ":is(header,[data-site-header])";
  const sel = selected === "header" ? h : selected === "announcement" ? `${h} .topbar` : selected === "branding" ? `${h} a[href="/"]` : `[data-region="${selected}"]`;
  return `
[data-region],${h},${h} .topbar,${h} a[href="/"]{cursor:pointer}
[data-region]{position:relative}
[data-region]:hover,${h}:hover,${h} .topbar:hover{outline:2px solid color-mix(in srgb,var(--brand) 55%,transparent);outline-offset:-2px}
${sel}{outline:2px solid var(--brand)!important;outline-offset:-2px}
header::before{content:"Header"}
[data-region]::before{content:attr(data-label)}
[data-region]::before,header::before{position:absolute;inset-inline-start:6px;top:6px;z-index:60;display:none;padding:2px 6px;font:800 10px/1.4 system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;background:rgba(0,0,0,.78);color:#fff;pointer-events:none}
[data-region]:hover::before,header:hover::before,[data-region="${selected}"]::before{display:block}
[data-region="${selected}"]::before{background:var(--brand);color:var(--brand-ink)}
[data-tools]{position:absolute;inset-inline-end:6px;top:6px;z-index:60;display:flex;gap:2px;padding:2px;background:var(--surface,#fff);border:1px solid var(--line,#ccd1d7);box-shadow:0 2px 8px rgba(0,0,0,.18)}
[data-tools] button{display:grid;place-items:center;width:28px;height:28px;border:0;background:transparent;color:var(--ink,#1b1f24);cursor:pointer}
[data-tools] button:hover:not(:disabled){background:var(--sunken,#f4f5f7)}
[data-tools] button:disabled{opacity:.35;cursor:default}
html{scrollbar-width:thin}`;
}

/** Renders `children` into a same-origin iframe sized to the device, so the storefront's own responsive rules apply, then shrinks it to fit. */
function PreviewFrame({ width, lang, dir, head, children }: { width: number; lang: string; dir: "ltr" | "rtl"; head: ReactNode; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [doc, setDoc] = useState<Document | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  // The iframe starts as about:blank and can reload, so keep following whichever document is current.
  useEffect(() => {
    const sync = () => { const d = frame.current?.contentDocument; setDoc((cur) => (d && d.location.href === "about:srcdoc" && d.readyState === "complete" && d.body ? (d === cur ? cur : d) : null)); };
    sync();
    const timer = setInterval(sync, 150);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e!.contentRect.width, h: e!.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!doc) return;
    const copy = (n: Element) => {
      if (!n.matches(HEAD_LINK) || n.hasAttribute("data-swap")) return;
      const href = (n as HTMLLinkElement).href;
      if (doc.head.querySelector(`link[href="${CSS.escape(href)}"]`)) return;
      const c = n.cloneNode(true) as HTMLLinkElement; c.media = "all"; doc.head.insertBefore(c, doc.head.firstChild);
    };
    document.head.querySelectorAll(HEAD_LINK).forEach(copy);
    const mo = new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach((n) => n instanceof Element && copy(n))));
    mo.observe(document.head, { childList: true });
    return () => mo.disconnect();
  }, [doc]);

  useEffect(() => { const el = doc?.documentElement; el?.setAttribute("lang", lang); el?.setAttribute("dir", dir); }, [doc, lang, dir]);

  const scale = size.w ? Math.min(1, (size.w - 32) / width) : 1;
  return (
    <div ref={box} className="flex min-h-0 flex-1 justify-center overflow-hidden p-4 pb-0">
      <div className="shrink-0 overflow-hidden rounded-t-xl border border-b-0 border-line bg-white shadow-lg" style={{ width: width * scale, height: size.h ? (size.h - 16) : undefined }}>
        <iframe ref={frame} title="Storefront preview" srcDoc="<!doctype html><html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'></head><body></body></html>"
                    style={{ width, height: size.h ? (size.h - 16) / scale : "100%", transform: `scale(${scale})`, transformOrigin: "top left", border: 0, display: "block", background: "#fff" }} />
      </div>
      {doc && createPortal(head, doc.head)}
      {doc && createPortal(children, doc.body)}
    </div>
  );
}

/** The real storefront (same header, homepage and footer components as the live site) drawn from the unsaved form state. Nothing is saved or navigated. */
export function StorePreview({ v, data, lang, width, slide, edit }: { v: AppearanceState; data: PreviewData; lang: Lang; width: number; slide: number; edit: PreviewEdit }) {
  useBrandFonts(v.branding.fontLatin, v.branding.fontArabic);
  const dir = useDirOf(lang);
  const t = useMemo(() => makeT(lang in DICT ? lang : "en"), [lang]);
  const root = useRef<HTMLDivElement>(null);
  const s: Settings = useMemo(() => ({
    ...data.base,
    branding: v.branding, hero: v.hero, home: v.home, announcement: v.announcement, footer: v.footer, trust: v.trust, header: v.header, social: v.social,
    store: { ...data.base.store, email: v.contact.email, address: v.contact.address, hours: v.contact.hours },
  }), [data.base, v]);
  const cats = useMemo(() => data.cats.map((c) => ({ slug: c.slug, name: c.name })), [data.cats]);

  // bring the selected region (or hero slide) into view when it is chosen from the panel
  useEffect(() => {
    const r = root.current; if (!r || !edit.selected) return;
    const target = edit.selected === "announcement" ? r.querySelector("header,[data-site-header]") : edit.selected === "header" || edit.selected === "branding" ? null : r.querySelector(`[data-region="${edit.selected}"]`);
    target?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [edit.selected]);
  useEffect(() => {
    const slides = root.current?.querySelectorAll<HTMLElement>('[data-region="hero"] [aria-roledescription="slide"]');
    slides?.[slide]?.scrollIntoView({ block: "nearest", inline: "start", behavior: "smooth" });
  }, [slide, v.hero.slides.length]);

  const sections = v.home.sections;
  const change = (next: Partial<AppearanceState>) => edit.change({ ...v, ...next });
  const act = (kind: string, id: string) => {
    if (id === "how") { if (kind === "toggle") change({ home: { ...v.home, how: { ...v.home.how, visible: !v.home.how.visible } } }); return; }
    const a = [...sections]; const i = a.findIndex((x) => x.id === id);
    if (i < 0) return;
    if (kind === "toggle") a[i] = { ...a[i]!, visible: !a[i]!.visible };
    else { const j = i + (kind === "up" ? -1 : 1); if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j]!, a[i]!]; }
    change({ home: { ...v.home, sections: a } });
  };

  const wrap: HomeWrap = (id, node, visible) => {
    const idx = sections.findIndex((x) => x.id === id);
    const on = edit.selected === id;
    const tool = (kind: string, label: string, icon: ReactNode, disabled?: boolean) => <button type="button" data-act={kind} data-id={id} aria-label={label} title={label} disabled={disabled}>{icon}</button>;
    return (
      <div data-region={id} data-label={LABELS[id] ?? id} className={visible ? "" : "opacity-45"}>
        {on && (
          <div data-tools>
            {id !== "how" && <>{tool("up", "Move up", <ArrowUp size={15} />, idx <= 0)}{tool("down", "Move down", <ArrowDown size={15} />, idx >= sections.length - 1)}</>}
            {tool("toggle", visible ? "Hide section" : "Show section", visible ? <EyeOff size={15} /> : <Eye size={15} />)}
          </div>
        )}
        {node}
      </div>
    );
  };

  // The preview is a picture of the site: no navigation, no forms, no cart, no language switch. A click selects what was hit.
  const onClickCapture = (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    const el = e.target as Element;
    const tool = el.closest<HTMLElement>("[data-act]");
    if (tool) { act(tool.dataset.act!, tool.dataset.id!); return; }
    const top = el.closest(".topbar");
    const id = top ? (el.closest("a,button") ? "header" : "announcement")
      : el.closest(':is(header,[data-site-header]) a[href="/"]') ? "branding"
      : el.closest("header,[data-site-header]") ? "header"
      : el.closest("[data-region]")?.getAttribute("data-region") ?? "";
    edit.select(id);
  };
  // themes get the owner's footer and header choices from their shop layout; other components apply them themselves
  const themed = BRAND.footer.layoutExtras;
  const head = (
    <>
      <link rel="stylesheet" href={googleFontsUrl(v.branding.fontLatin, v.branding.fontArabic)} />
      <style>{brandCss(v.branding, dir === "rtl")}{extraCss(v.extra)}{studioCss(edit.selected || "-")}{BRAND.themeClass ? headerCss(v.header) + footerCss(v.footer) : ""}</style>
    </>
  );

  return (
    <PreviewFrame width={width} lang={lang} dir={dir} head={head}>
      <div ref={root} className={BRAND.themeClass || "v4"} onClickCapture={onClickCapture} onSubmitCapture={(e) => e.preventDefault()} onAuxClickCapture={(e) => e.preventDefault()}>
        <SiteHeader s={s} lang={lang} t={t} categories={cats} />
        <main id="main"><HomeView s={s} lang={lang} t={t} codMode={s.checkout.codMode} data={data} wrap={wrap} /></main>
        <div data-region="footer" data-label={LABELS.footer}>
          <SiteFooter s={themed ? footerSettings(s) : s} lang={lang} t={themed ? ownerFooterText(t, s, lang) : t} pages={themed && !s.footer.showPages ? [] : data.pages} {...{ categories: cats }} />
          {themed && <FooterExtras s={s} lang={lang} />}
        </div>
      </div>
    </PreviewFrame>
  );
}
