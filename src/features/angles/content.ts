/** What an angle page overrides on its product. Pure. */
export type I18nText = Partial<Record<string, string>>;
export const ANGLE_FIELDS = ["name", "shortDesc", "longDesc", "seoTitle", "seoDesc"] as const;
export type AngleField = (typeof ANGLE_FIELDS)[number];
export type AngleContent = Record<AngleField, I18nText>;

export type AdCopy = { language: string; hook: string; primaryText: string; headline: string; cta: string };
export type AngleBrief = { hook: string; buyer: string; why: string; objections: string[]; adCopy: AdCopy[] };

const object = (raw: unknown): Record<string, unknown> => {
  let v = raw;
  if (typeof raw === "string") { try { v = JSON.parse(raw); } catch { return {}; } }
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
};
const texts = (raw: unknown): Record<string, string> => Object.fromEntries(Object.entries(object(raw)).filter((e): e is [string, string] => typeof e[1] === "string" && e[1].trim() !== ""));

export function parseContent(raw: unknown): AngleContent {
  const o = object(raw);
  return Object.fromEntries(ANGLE_FIELDS.map((f) => [f, texts(o[f])])) as AngleContent;
}
export function parseBrief(raw: unknown): AngleBrief {
  const o = object(raw);
  const s = (v: unknown) => (typeof v === "string" ? v : "");
  return {
    hook: s(o.hook), buyer: s(o.buyer), why: s(o.why),
    objections: Array.isArray(o.objections) ? o.objections.map(s).filter(Boolean) : [],
    adCopy: Array.isArray(o.adCopy) ? o.adCopy.map((c) => { const x = object(c); return { language: s(x.language), hook: s(x.hook), primaryText: s(x.primaryText), headline: s(x.headline), cta: s(x.cta) }; }) : [],
  };
}
export function parseOrder(raw: string): string[] {
  try { const v: unknown = JSON.parse(raw); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []; } catch { return []; }
}

/** The product's text with the angle's on top, per language; a language the angle leaves empty keeps the product's. */
export const mergeI18n = (base: string, over: I18nText): string => (Object.keys(over).length ? JSON.stringify({ ...texts(base), ...texts(over) }) : base);

/** Images in the angle's order; anything it does not mention keeps the product's order after them. */
export function orderImages<T extends { id: string }>(images: T[], order: string[]): T[] {
  const first = order.flatMap((id) => images.filter((i) => i.id === id));
  return [...first, ...images.filter((i) => !order.includes(i.id))];
}

type Overridable = { slug: string; name: string; shortDesc: string; longDesc: string; seoTitle: string; seoDesc: string; images: { id: string }[] };

/** Same product (id, price, stock, variants), told from the angle's point of view. */
export function applyAngle<T extends Overridable>(product: T, angle: { slug: string; content: AngleContent; imageOrder: string[] }): T {
  const c = angle.content;
  return {
    ...product,
    slug: angle.slug,
    name: mergeI18n(product.name, c.name),
    shortDesc: mergeI18n(product.shortDesc, c.shortDesc),
    longDesc: mergeI18n(product.longDesc, c.longDesc),
    seoTitle: mergeI18n(product.seoTitle, c.seoTitle),
    seoDesc: mergeI18n(product.seoDesc, c.seoDesc),
    images: orderImages(product.images as T["images"], angle.imageOrder),
  };
}

/** The product-page slug a Referer points at, whatever language prefix it has. */
export function slugFromPageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const m = /^(?:\/[a-z]{2})?\/p\/([^/]+)\/?$/.exec(new URL(url).pathname);
    return m ? decodeURIComponent(m[1]!) : null;
  } catch { return null; }
}

export const ANGLE_COOKIE = "he_angle";
const COOKIE_SLUG = /^[^\s,;=/]{1,120}$/;
/** Angle pages a visitor opened, newest first. */
export const cookieSlugs = (value: string | null | undefined): string[] =>
  (value ?? "").split(",").flatMap((v) => { try { const s = decodeURIComponent(v); return COOKIE_SLUG.test(s) ? [s] : []; } catch { return []; } }).slice(0, 5);

/** Where an order may have come from, most reliable first: the page it was placed on, then the angle pages visited before (cart checkout). */
export const orderPageSlugs = (referer: string | null | undefined, cookie: string | null | undefined): string[] =>
  [...new Set([slugFromPageUrl(referer), ...cookieSlugs(cookie)].filter((s): s is string => !!s))];
