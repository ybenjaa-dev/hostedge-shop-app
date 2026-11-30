/** A page draft → the store's rich text. Every piece of model (or owner) text is escaped: no markup survives from it. Pure. */
import { escapeHtml, plainToHtml, sanitizeHtml } from "@/lib/rich-text";
import type { PageDraft, PageLang } from "./results";

const HEADINGS: Record<PageLang, { benefits: string; faq: string }> = {
  fr: { benefits: "Pourquoi le choisir", faq: "Questions fréquentes" },
  ar: { benefits: "لماذا تختاره", faq: "أسئلة شائعة" },
  en: { benefits: "Why choose it", faq: "Common questions" },
};
const plain = (s: string) => plainToHtml(escapeHtml(s));

export function composeLongDesc(d: PageDraft, lang: PageLang): string {
  const h = HEADINGS[lang];
  const benefits = d.benefits.filter((b) => b.title || b.text);
  const faq = d.faq.filter((f) => f.question && f.answer);
  const html = [
    d.intro ? plain(d.intro) : "",
    benefits.length ? `<h3>${h.benefits}</h3><ul>${benefits.map((b) => `<li><strong>${escapeHtml(b.title)}</strong>${b.text ? ` ${escapeHtml(b.text)}` : ""}</li>`).join("")}</ul>` : "",
    faq.length ? `<h3>${h.faq}</h3>${faq.map((f) => `<p><strong>${escapeHtml(f.question)}</strong><br>${escapeHtml(f.answer)}</p>`).join("")}` : "",
  ].join("");
  return html ? sanitizeHtml(html) : "";
}

/** Page drafts per language → the fields of a product or angle page. */
export function toPageContent(pages: Partial<Record<PageLang, PageDraft>>) {
  const pick = (f: (d: PageDraft, l: PageLang) => string) => Object.fromEntries((Object.entries(pages) as [PageLang, PageDraft][]).map(([l, d]) => [l, f(d, l)]).filter(([, v]) => v)) as Partial<Record<PageLang, string>>;
  return {
    name: pick((d) => d.title),
    shortDesc: pick((d) => d.shortDescription),
    longDesc: pick(composeLongDesc),
    seoTitle: pick((d) => d.seoTitle),
    seoDesc: pick((d) => d.seoDescription),
  };
}
