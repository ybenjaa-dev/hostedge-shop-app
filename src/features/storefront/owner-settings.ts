/**
 * Applies the owner's Appearance choices (section titles, how-it-works wording, header and footer toggles) to a theme
 * without touching its markup: themes pass the adjusted `t`, settings and lists to their own components. Pure.
 */
import type { DictKey, TFn } from "@/lib/dict";
import { tr, type I18n, type Lang } from "@/lib/i18n-core";
import type { Settings } from "@/lib/settings";

function override(t: TFn, map: Record<string, I18n | undefined>, lang: Lang): TFn {
  return (key: DictKey, vars) => {
    const own = map[key];
    return (own && tr(own, lang)) || t(key, vars);
  };
}

/** Home page: custom section headings and how-it-works texts; empty entries keep the theme's own wording. */
export function ownerText(t: TFn, s: Settings, lang: Lang): TFn {
  const { titles, how } = s.home;
  const map: Record<string, I18n | undefined> = {
    "home.categories": titles.categories,
    "home.featured": titles.featured,
    "home.bestsellers": titles.bestsellers,
    "home.reviews": titles.reviews,
    "lux.signature": titles.featured, // the watch theme's name for its featured shelf
  };
  for (const prefix of ["how", "lux.how"]) {
    map[`${prefix}.title`] = how.title;
    how.steps.forEach((step, i) => {
      map[`${prefix}.s${i + 1}`] = step.title;
      map[`${prefix}.s${i + 1}d`] = step.text;
    });
  }
  return override(t, map, lang);
}

export const ownerFooterText = (t: TFn, s: Settings, lang: Lang): TFn =>
  override(t, {
    // each theme names its footer columns with its own dictionary key
    "shop.category": s.footer.categoriesTitle, "bk.genres": s.footer.categoriesTitle, "nav.collections": s.footer.categoriesTitle, "lux.collections": s.footer.categoriesTitle, "footer.explore": s.footer.categoriesTitle,
    "footer.pages": s.footer.pagesTitle, "lux.maison": s.footer.pagesTitle,
    "footer.contact": s.footer.contactTitle, "footer.showroom": s.footer.contactTitle, "lux.concierge": s.footer.contactTitle,
  }, lang);

/** The settings a themed footer should see: hidden blocks are emptied, so the theme's markup simply has nothing to list. */
export function footerSettings(s: Settings): Settings {
  const { showContact, showSocial } = s.footer;
  return {
    ...s,
    social: showSocial ? s.social : { instagram: "", facebook: "", tiktok: "", snapchat: "", youtube: "", x: "", whatsappChannel: "" },
    store: showContact ? s.store : { ...s.store, phones: [], whatsapp: "", email: "", address: {}, hours: {} },
  };
}

/** Themes mark their header with <header>, or `data-site-header` when it is built from other elements. */
export const HEADER = ":is(header,[data-site-header])";
const hide = (selector: string) => `${selector}{display:none!important}`;

/** CSS that hides the header parts the owner switched off, whatever the theme's markup. Built from booleans only. */
export function headerCss(h: Settings["header"]): string {
  return [
    h.utilityBar ? "" : hide(`${HEADER} .topbar`),
    h.phone ? "" : hide(`${HEADER} a[href^="tel:"]`),
    h.track ? "" : hide(`${HEADER} a[href$="/track"]`),
    h.categoryNav ? "" : `@media (min-width:768px){${hide(`${HEADER} nav a[href*="/category/"]`)}}`,
    h.searchCategories ? "" : hide(`${HEADER} form[role="search"] [aria-haspopup="listbox"]`),
  ].join("");
}

/** Removes whole footer blocks (heading included); theme footers tag them with `data-fc`. */
export function footerCss(f: Settings["footer"]): string {
  const off = [["categories", f.showCategories], ["pages", f.showPages], ["contact", f.showContact], ["social", f.showSocial], ["top", f.showBackToTop]] as const;
  return off.filter(([, on]) => !on).map(([name]) => hide(`footer [data-fc="${name}"]`)).join("");
}
