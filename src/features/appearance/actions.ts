"use server";
import { z } from "zod";
import { run, audit, type ActionState } from "@/features/admin/run";
import { getSettings, saveSettings, type Settings } from "@/lib/settings";
import { ALL_LATIN_FONTS, ARABIC_FONTS } from "@/lib/fonts";
import { BACKGROUND, CASE, ROUNDNESS, TEXT_SIZE, WIDTH, parseExtra } from "@/lib/appearance-extra";
import { saveExtra } from "@/lib/appearance-extra-server";
import { jsonField, parse, refresh, fail } from "@/features/settings/lib";

const t = (max: number) => z.string().max(max).optional();
const i18n = (max = 300) => z.object({ ar: t(max), fr: t(max), en: t(max) }).transform((o) => {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(o)) if (v && v.trim()) out[k] = v.trim();
  return out;
});
const link = z.string().max(300).refine((v) => v === "" || v.startsWith("/") || /^https?:\/\//i.test(v), "Links must start with / or https://");
const image = z.string().max(300);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Colors must look like #0f766e");
const SECTION_IDS = ["hero", "categories", "featured", "bestsellers", "banner", "reviews", "trust"] as const;

const payload = z.object({
  branding: z.object({
    logo: image, favicon: image, primary: hex, secondary: hex, accent: hex,
    buttonStyle: z.enum(["rounded", "pill", "square"]),
    fontLatin: z.string().refine((f) => ALL_LATIN_FONTS.includes(f), "Unknown Latin font"),
    fontArabic: z.string().refine((f) => (ARABIC_FONTS as readonly string[]).includes(f), "Unknown Arabic font"),
  }),
  hero: z.object({
    slides: z.array(z.object({ image, title: i18n(160), sub: i18n(300), cta: i18n(60), href: link, cta2: i18n(60).optional(), href2: link.optional() })).max(10, "At most 10 slides"),
  }),
  home: z.object({
    sections: z.array(z.object({ id: z.enum(SECTION_IDS), visible: z.boolean() })).length(SECTION_IDS.length, "All sections are required"),
    banner: z.object({ image, title: i18n(160), sub: i18n(300), href: link }),
    titles: z.object({ categories: i18n(80).optional(), featured: i18n(80).optional(), bestsellers: i18n(80).optional(), reviews: i18n(80).optional() }),
    how: z.object({ visible: z.boolean(), title: i18n(80), steps: z.array(z.object({ title: i18n(80), text: i18n(200) })).max(3) }),
  }),
  header: z.object({ utilityBar: z.boolean(), phone: z.boolean(), track: z.boolean(), categoryNav: z.boolean(), searchCategories: z.boolean() }),
  social: z.object({ instagram: link, facebook: link, tiktok: link, snapchat: link, youtube: link, x: link, whatsappChannel: link }),
  contact: z.object({ email: z.string().max(200).refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email"), address: i18n(300), hours: i18n(300) }),
  announcement: z.object({ enabled: z.boolean(), text: i18n(200), href: link }),
  footer: z.object({
    text: i18n(1000), showCategories: z.boolean(), showPages: z.boolean(), showContact: z.boolean(), showSocial: z.boolean(), showBackToTop: z.boolean(),
    categoriesTitle: i18n(60), pagesTitle: i18n(60), contactTitle: i18n(60), copyright: i18n(200),
    links: z.array(z.object({ label: i18n(60), href: link })).max(10, "At most 10 footer links"),
  }),
  extra: z.object({ roundness: z.enum(ROUNDNESS), textSize: z.enum(TEXT_SIZE), width: z.enum(WIDTH), background: z.enum(BACKGROUND), bgCustom: hex, headingCase: z.enum(CASE), buttonCase: z.enum(CASE) }).optional(),
  trust: z.array(z.object({ icon: z.enum(["cod", "returns", "delivery", "secure", "support", "quality"]), title: i18n(60), text: i18n(160) })).max(8, "At most 8 trust badges"),
});

export async function saveAppearance(_p: ActionState, form: FormData): Promise<ActionState> {
  return run("appearance.edit", async (user) => {
    const p = parse(payload, jsonField(form, "payload"));
    if (!p.ok) return p.state;
    const d = p.data;
    const empty = d.hero.slides.findIndex((sl) => !sl.image && !Object.keys(sl.title).length);
    if (empty >= 0) return fail(`Slide ${empty + 1} needs an image or a title`);
    if (new Set(d.home.sections.map((s) => s.id)).size !== SECTION_IDS.length) return fail("Each homepage section must appear exactly once");
    await saveSettings("branding", d.branding as Settings["branding"]);
    await saveSettings("hero", { slides: d.hero.slides as Settings["hero"]["slides"] });
    await saveSettings("home", d.home as Settings["home"]);
    await saveSettings("announcement", d.announcement as Settings["announcement"]);
    await saveSettings("footer", d.footer as Settings["footer"]);
    await saveSettings("header", d.header);
    await saveSettings("social", d.social);
    const cur = await getSettings();
    await saveSettings("store", { ...cur.store, email: d.contact.email, address: d.contact.address, hours: d.contact.hours });
    await saveSettings("trust", d.trust as Settings["trust"]);
    if (d.extra) await saveExtra(parseExtra(d.extra));
    await audit(user, "appearance.update", "settings", "appearance");
    refresh();
    return { message: "Appearance saved — the storefront is updated" };
  });
}
