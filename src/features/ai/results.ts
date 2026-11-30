/** The shapes a model must answer with: a JSON schema to ask with and a zod schema to check what comes back. Pure. */
import { z } from "zod";

export const PAGE_LANGS = ["fr", "ar", "en"] as const;
export type PageLang = (typeof PAGE_LANGS)[number];
export const COPY_LANGS = ["fr", "ar", "darija", "en"] as const;
export type CopyLang = (typeof COPY_LANGS)[number];
export const COPY_LANG_LABEL: Record<CopyLang, string> = { fr: "French", ar: "Arabic", darija: "Darija", en: "English" };

/** Darija is written into the Arabic page when standard Arabic was not asked for; otherwise it is ad copy only. */
export function pageLanguages(selected: readonly CopyLang[]): { lang: PageLang; write: string }[] {
  const out: { lang: PageLang; write: string }[] = [];
  if (selected.includes("fr")) out.push({ lang: "fr", write: "French" });
  if (selected.includes("ar")) out.push({ lang: "ar", write: "Modern Standard Arabic" });
  else if (selected.includes("darija")) out.push({ lang: "ar", write: "Moroccan Darija in Arabic script" });
  if (selected.includes("en")) out.push({ lang: "en", write: "English" });
  return out;
}

const text = (max: number) => z.string().trim().transform((s) => s.slice(0, max));
const list = <T extends z.ZodType>(item: T, max: number) => z.array(item).default([]).transform((a) => a.slice(0, max));

export const angleSchema = z.object({
  name: text(80).pipe(z.string().min(1)), buyer: text(300).default(""), hook: text(300).default(""), why: text(1000).default(""),
  evidence: list(text(400), 8), headline: text(200).default(""), objections: list(text(300), 8),
});
export type MarketingAngle = z.infer<typeof angleSchema>;
export const anglesResult = z.object({ angles: z.array(angleSchema).min(1).transform((a) => a.slice(0, 8)), warnings: list(text(400), 10) });

export const pageDraft = z.object({
  title: text(200).pipe(z.string().min(1)), shortDescription: text(600).default(""), intro: text(4000).default(""),
  benefits: list(z.object({ title: text(160), text: text(800).default("") }), 10),
  faq: list(z.object({ question: text(240), answer: text(1200) }), 10),
  seoTitle: text(120).default(""), seoDescription: text(320).default(""),
});
export type PageDraft = z.infer<typeof pageDraft>;
export const adCopySchema = z.object({ language: text(12), hook: text(300).default(""), primaryText: text(3000).default(""), headline: text(200).default(""), cta: text(60).default("") });
export type AdCopyDraft = z.infer<typeof adCopySchema>;

export const pageResult = (langs: readonly PageLang[]) => z.object({
  pages: z.object(Object.fromEntries(langs.map((l) => [l, pageDraft])) as Record<PageLang, typeof pageDraft>),
  adCopy: list(adCopySchema, 8),
  warnings: list(text(400), 10),
});
export type PageResult = { pages: Partial<Record<PageLang, PageDraft>>; adCopy: AdCopyDraft[]; warnings: string[] };

type JsonSchema = Record<string, unknown>;
const s: JsonSchema = { type: "string" };
const arr = (items: JsonSchema): JsonSchema => ({ type: "array", items });
const object = (properties: Record<string, JsonSchema>): JsonSchema => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });

export const ANGLES_JSON_SCHEMA = object({ angles: arr(object({ name: s, buyer: s, hook: s, why: s, evidence: arr(s), headline: s, objections: arr(s) })), warnings: arr(s) });

export const pageJsonSchema = (langs: readonly PageLang[]) => object({
  pages: object(Object.fromEntries(langs.map((l) => [l, object({ title: s, shortDescription: s, intro: s, benefits: arr(object({ title: s, text: s })), faq: arr(object({ question: s, answer: s })), seoTitle: s, seoDescription: s })]))),
  adCopy: arr(object({ language: s, hook: s, primaryText: s, headline: s, cta: s })),
  warnings: arr(s),
});
