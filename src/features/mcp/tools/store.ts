import "server-only";
import { z } from "zod";
import { getSettings } from "@/lib/settings";
import { getExtra } from "@/lib/appearance-extra-server";
import { getDashboard } from "@/features/admin/dashboard-queries";
import { getProductCounts } from "@/features/catalog-admin/queries";
import { deleteCoupon, saveCoupon } from "@/features/catalog-admin/promo-actions";
import { deletePage, savePage } from "@/features/catalog-admin/pages-actions";
import { saveAppearance } from "@/features/appearance/actions";
import { tool, ToolError } from "../protocol";
import { amount, check, created, db, formData, i18n, id, money, parseJson } from "../helpers";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const isoDay = (t: number | null) => (t ? new Date(t).toISOString().slice(0, 10) : "");
const SECTIONS = ["hero", "categories", "featured", "bestsellers", "banner", "reviews", "trust"] as const;
const link = z.string().max(300);

/** The appearance screen saves everything at once: start from what is stored and lay the change on top. */
async function appearancePayload() {
  const s = await getSettings();
  return {
    branding: s.branding, hero: s.hero, home: s.home, header: s.header, social: s.social, announcement: s.announcement, footer: s.footer, trust: s.trust,
    contact: { email: s.store.email, address: s.store.address, hours: s.store.hours },
    extra: await getExtra(),
  };
}

export const storeTools = [
  tool("store_overview", "read", "Store name, currency, product counts and sales figures for the last N days.", z.object({ days: z.number().int().min(1).max(365).default(30) }), async (a) => {
    const s = await getSettings();
    const to = Date.now();
    const d = await getDashboard(to - a.days * 86400_000, to, "staff");
    const { currency, major } = await money();
    const moneyKeys = new Set(["revenue", "collected", "avgOrder", "aov", "total", "value"]);
    const readable: unknown = JSON.parse(JSON.stringify(d), (k, v: unknown) => (typeof v === "number" && moneyKeys.has(k) ? major(v) : v));
    return { name: s.store.name, currency, country: s.store.country, languages: s.store.langs, products: await getProductCounts(), days: a.days, sales: readable };
  }),

  tool("coupons_list", "read", "All discount codes.", z.object({}), async () => {
    const { currency, major } = await money();
    const rows = (await db().prepare("SELECT * FROM coupons ORDER BY code").all<{ id: string; code: string; type: string; value: number; min_subtotal: number; max_uses: number | null; used: number; starts_at: number | null; ends_at: number | null; active: number }>()).results;
    return { currency, coupons: rows.map((c) => ({ id: c.id, code: c.code, type: c.type, value: c.type === "fixed" ? major(c.value) : c.value, minSubtotal: major(c.min_subtotal), maxUses: c.max_uses, used: c.used, startsAt: isoDay(c.starts_at), endsAt: isoDay(c.ends_at), active: !!c.active })) };
  }),
  tool("coupons_save", "write", "Create a coupon (no id) or change one (with id).", z.object({ id: z.string().max(40).optional(), code: z.string().max(30).optional(), type: z.enum(["percent", "fixed", "free_shipping"]).optional(), value: amount.optional().describe("Percent, or amount for fixed"), minSubtotal: amount.optional(), maxUses: z.number().int().min(1).nullable().optional(), startsAt: z.union([day, z.literal("")]).optional(), endsAt: z.union([day, z.literal("")]).optional(), active: z.boolean().optional() }), async (a) => {
    const cur = a.id ? await db().prepare("SELECT * FROM coupons WHERE id = ?").bind(a.id).first<{ code: string; type: "percent" | "fixed" | "free_shipping"; value: number; min_subtotal: number; max_uses: number | null; starts_at: number | null; ends_at: number | null; active: number }>() : null;
    if (a.id && !cur) throw new ToolError("Coupon not found");
    const { major } = await money();
    const type = a.type ?? cur?.type ?? "percent";
    const code = (a.code ?? cur?.code ?? "").toUpperCase();
    check(await saveCoupon(undefined, formData({
      id: a.id, code, type,
      value: a.value ?? (cur ? (cur.type === "fixed" ? major(cur.value) : cur.value) : ""),
      minSubtotal: a.minSubtotal ?? major(cur?.min_subtotal) ?? "0",
      maxUses: a.maxUses === null ? "" : a.maxUses ?? cur?.max_uses ?? "",
      startsAt: a.startsAt ?? isoDay(cur?.starts_at ?? null), endsAt: a.endsAt ?? isoDay(cur?.ends_at ?? null),
      active: a.active ?? (cur ? !!cur.active : true),
    })));
    return db().prepare("SELECT id, code FROM coupons WHERE code = ?").bind(code).first();
  }),
  tool("coupons_delete", "destructive", "Delete a coupon.", z.object({ id }), async (a) => ({ message: check(await deleteCoupon(undefined, formData({ id: a.id }))).message })),

  tool("pages_list", "read", "Content pages (about, returns…).", z.object({}), async () => (await db().prepare("SELECT id, slug, title, published, position FROM pages ORDER BY position").all<{ title: string }>()).results.map((p) => ({ ...p, title: parseJson(p.title) }))),
  tool("pages_get", "read", "One page with its text.", z.object({ id }), async (a) => {
    const p = await db().prepare("SELECT * FROM pages WHERE id = ?").bind(a.id).first<{ title: string; body: string }>();
    if (!p) throw new ToolError("Page not found");
    return { ...p, title: parseJson(p.title), body: parseJson(p.body) };
  }),
  tool("pages_save", "write", "Create a page (no id) or change one (with id). Body accepts simple HTML.", z.object({ id: z.string().max(40).optional(), slug: z.string().max(60).optional(), title: i18n.optional(), body: i18n.optional(), published: z.boolean().optional(), position: z.number().int().min(0).max(9999).optional() }), async (a) => {
    const cur = a.id ? await db().prepare("SELECT * FROM pages WHERE id = ?").bind(a.id).first<{ slug: string; title: string; body: string; published: number; position: number }>() : null;
    if (a.id && !cur) throw new ToolError("Page not found");
    const f = formData({ id: a.id, slug: a.slug ?? cur?.slug ?? "", position: a.position ?? cur?.position ?? 0, published: a.published ?? (cur ? !!cur.published : false) }, { title: { ...parseJson(cur?.title), ...a.title }, body: { ...parseJson(cur?.body), ...a.body } });
    const newId = await created(() => savePage(undefined, f));
    return { id: a.id ?? newId };
  }),
  tool("pages_delete", "destructive", "Delete a page.", z.object({ id }), async (a) => ({ message: check(await deletePage(undefined, formData({ id: a.id }))).message })),

  tool("appearance_get", "read", "Homepage and look: hero slides, section order and titles, announcement, banner, trust badges, header, footer, colours.", z.object({}), async () => {
    const p = await appearancePayload();
    return { branding: p.branding, hero: p.hero, home: p.home, header: p.header, announcement: p.announcement, footer: p.footer, trust: p.trust };
  }),
  tool("appearance_update", "write", "Change homepage content. Only the parts you send change. heroSlides, sections, trust and howSteps replace the whole list.", z.object({
    announcement: z.object({ enabled: z.boolean().optional(), text: i18n.optional(), href: link.optional() }).optional(),
    heroSlides: z.array(z.object({ image: z.string().max(300).default("").describe("Media key"), title: i18n.default({}), sub: i18n.default({}), cta: i18n.default({}), href: link.default("/shop") })).max(10).optional(),
    sections: z.array(z.object({ id: z.enum(SECTIONS), visible: z.boolean() })).length(SECTIONS.length).optional(),
    sectionTitles: z.object({ categories: i18n.optional(), featured: i18n.optional(), bestsellers: i18n.optional(), reviews: i18n.optional() }).optional(),
    banner: z.object({ image: z.string().max(300).optional(), title: i18n.optional(), sub: i18n.optional(), href: link.optional() }).optional(),
    howVisible: z.boolean().optional(),
    howSteps: z.array(z.object({ title: i18n.default({}), text: i18n.default({}) })).max(3).optional(),
    trust: z.array(z.object({ icon: z.enum(["cod", "returns", "delivery", "secure", "support", "quality"]), title: i18n, text: i18n })).max(8).optional(),
    footerText: i18n.optional(),
    colors: z.object({ primary: z.string().optional(), secondary: z.string().optional(), accent: z.string().optional() }).optional(),
  }), async (a) => {
    const p = await appearancePayload();
    const next = {
      ...p,
      branding: { ...p.branding, ...a.colors },
      announcement: { ...p.announcement, ...a.announcement },
      hero: a.heroSlides ? { slides: a.heroSlides } : p.hero,
      home: {
        ...p.home,
        sections: a.sections ?? p.home.sections,
        titles: { ...p.home.titles, ...a.sectionTitles },
        banner: { ...p.home.banner, ...a.banner },
        how: { ...p.home.how, visible: a.howVisible ?? p.home.how.visible, steps: a.howSteps ?? p.home.how.steps },
      },
      trust: a.trust ?? p.trust,
      footer: { ...p.footer, text: a.footerText ?? p.footer.text },
    };
    return { message: check(await saveAppearance(undefined, formData({ payload: JSON.stringify(next) }))).message };
  }),
];
