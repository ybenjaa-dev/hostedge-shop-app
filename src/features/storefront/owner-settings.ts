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
  override(t, { "shop.category": s.footer.categoriesTitle, "footer.pages": s.footer.pagesTitle, "footer.contact": s.footer.contactTitle }, lang);

/** The settings a themed footer should see: hidden blocks are emptied, so the theme's markup simply has nothing to list. */
export function footerSettings(s: Settings): Settings {
  const { showContact, showSocial } = s.footer;
  return {
    ...s,
    social: showSocial ? s.social : { instagram: "", facebook: "", tiktok: "", snapchat: "", youtube: "", x: "", whatsappChannel: "" },
    store: showContact ? s.store : { ...s.store, phones: [], whatsapp: "", email: "", address: {}, hours: {} },
  };
}

/** CSS that hides the header parts the owner switched off, whatever the theme's markup. Built from booleans only. */
export function headerCss(h: Settings["header"]): string {
  const hide = (selector: string) => `${selector}{display:none!important}`;
  return [
    h.utilityBar ? "" : hide("header .topbar"),
    h.phone ? "" : hide('header a[href^="tel:"]'),
    h.track ? "" : hide('header a[href$="/track"]'),
    h.categoryNav ? "" : `@media (min-width:768px){${hide('header nav a[href*="/category/"]')}}`,
    h.searchCategories ? "" : hide('header form[role="search"] [aria-haspopup="listbox"]'),
  ].join("");
}
