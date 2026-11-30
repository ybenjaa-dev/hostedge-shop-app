"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { run, audit, type ActionState } from "@/features/admin/run";
import { assertUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { rateLimit } from "@/lib/ratelimit";
import { toMajorString } from "@/lib/money";
import { fail, firstError } from "@/features/settings/lib";
import { getLabItem, LabError, saveLabCreative, type LabFull } from "@/features/lab/server";
import { createDraftProduct } from "@/features/lab/draft-product";
import { fetchLanding } from "@/features/lab/landing-server";
import { AngleError, saveAngle } from "@/features/angles/server";
import { activeModel } from "./config";
import { buildBrief, type Brief, type Landing } from "./brief";
import { ANGLES_JSON_SCHEMA, adCopySchema, angleSchema, anglesResult, COPY_LANGS, pageDraft, pageJsonSchema, pageLanguages, pageResult, PAGE_LANGS } from "./results";
import { anglesPrompt, pagePrompt, SYSTEM } from "./prompts";
import { toPageContent } from "./compose";
import { generate, usageLine } from "./generate";
import { AiError } from "./providers";

const itemId = z.string().min(1).max(40);

async function guarded(fn: (user: Parameters<Parameters<typeof run>[1]>[0]) => Promise<ActionState>): Promise<ActionState> {
  return run("lab.edit", async (user) => {
    await assertUser("products.edit");
    try { return await fn(user); } catch (e) {
      if (e instanceof AiError || e instanceof LabError || e instanceof AngleError) return fail(e.message);
      throw e;
    }
  });
}

async function load(id: string): Promise<LabFull> {
  const item = await getLabItem(id);
  if (!item) throw new LabError("Product Lab item not found");
  return item;
}

/** Title and price from the sellers' own product pages (never Meta's); a page that cannot be read is skipped. */
async function sellerPages(item: LabFull): Promise<Landing[]> {
  const urls = [...new Set([...item.adList.map((a) => a.landingUrl), ...item.linkList.filter((l) => ["landing", "competitor", "supplier"].includes(l.type)).map((l) => l.url)].filter((u) => u.startsWith("https://")))].slice(0, 4);
  const read = await Promise.all(urls.map(async (url) => { try { const m = await fetchLanding(url); return { url, title: m.title, price: m.price }; } catch { return null; } }));
  return read.filter((x): x is Landing => !!x);
}

async function briefFor(item: LabFull, withPages: boolean): Promise<Brief> {
  const s = await getSettings();
  const money = (n: unknown) => (typeof n === "number" && n > 0 ? toMajorString(n, s.store.currency) : "");
  const e = item.economics as unknown as Record<string, unknown>;
  const economics = { productCost: money(e.productCost), confirmRatePercent: e.confirmRate, deliveryRatePercent: e.deliveryRate };
  return buildBrief({ ...item, economics }, { currency: s.store.currency, country: s.store.country, sellPrice: money(e.sellPrice) }, withPages ? await sellerPages(item) : []);
}

/** Exactly what would be sent about this product, to show before anything leaves the store. */
export async function aiPreviewAction(input: unknown): Promise<ActionState> {
  return guarded(async () => {
    const p = z.object({ itemId, withPages: z.boolean() }).parse(input);
    return { fields: { brief: JSON.stringify(await briefFor(await load(p.itemId), p.withPages), null, 2) } };
  });
}

const limit = async (userId: string) => {
  if (!(await rateLimit(`ai-write:${userId}`, 60, 3600)).ok) throw new AiError("That is a lot of AI requests for one hour. Try again later.");
};

export async function aiAnglesAction(input: unknown): Promise<ActionState> {
  return guarded(async (user) => {
    const p = z.object({ itemId, withPages: z.boolean() }).parse(input);
    const item = await load(p.itemId);
    const ai = await activeModel();
    await limit(user.id);
    const r = await generate({ ...ai, system: SYSTEM, user: anglesPrompt(await briefFor(item, p.withPages)), schema: ANGLES_JSON_SCHEMA }, anglesResult);
    await audit(user, "ai.angles", "lab", item.id, { model: r.model });
    return { fields: { result: JSON.stringify(r.data), usage: usageLine(r.model, r.usage) } };
  });
}

/** One page per call keeps each request short enough for the Worker and shows progress. */
export async function aiPageAction(input: unknown): Promise<ActionState> {
  return guarded(async (user) => {
    const p = z.object({ itemId, withPages: z.boolean(), angle: angleSchema, languages: z.array(z.enum(COPY_LANGS)).min(1, "Pick at least one language") }).safeParse(input);
    if (!p.success) return fail(firstError(p.error));
    const langs = pageLanguages(p.data.languages).map((l) => l.lang);
    if (!langs.length) return fail("Pick at least one page language");
    const item = await load(p.data.itemId);
    const ai = await activeModel();
    await limit(user.id);
    const r = await generate({ ...ai, system: SYSTEM, user: pagePrompt(await briefFor(item, p.data.withPages), p.data.angle, p.data.languages), schema: pageJsonSchema(langs) }, pageResult(langs));
    await audit(user, "ai.page", "lab", item.id, { model: r.model, angle: p.data.angle.name });
    return { fields: { result: JSON.stringify(r.data), usage: usageLine(r.model, r.usage) } };
  });
}

const createInput = z.object({
  itemId,
  /** Which draft becomes the product itself when the item has none yet. */
  mainIndex: z.number().int().min(0).max(7).default(0),
  drafts: z.array(z.object({
    angle: angleSchema,
    pages: z.partialRecord(z.enum(PAGE_LANGS), pageDraft),
    adCopy: z.array(adCopySchema).max(8).default([]),
  })).min(1).max(8),
});

/** Save what the owner reviewed: the product (if there is none) and one linked, unpublished angle page for each other angle. */
export async function aiCreateAction(input: unknown): Promise<ActionState> {
  return guarded(async (user) => {
    const p = createInput.safeParse(input);
    if (!p.success) return fail(firstError(p.error));
    const item = await load(p.data.itemId);
    let productId = item.product?.id ?? "";
    let rest = p.data.drafts;
    if (!productId) {
      const main = p.data.drafts[p.data.mainIndex] ?? p.data.drafts[0]!;
      productId = await createDraftProduct(item, toPageContent(main.pages));
      rest = p.data.drafts.filter((d) => d !== main);
    }
    for (const d of rest) {
      await saveAngle({ productId, labItemId: item.id, name: d.angle.name.length < 2 ? "Angle" : d.angle.name, slug: "", status: "draft", content: toPageContent(d.pages), brief: { hook: d.angle.hook, buyer: d.angle.buyer, why: d.angle.why, objections: d.angle.objections, adCopy: d.adCopy } });
    }
    const languages = new Set<string>(COPY_LANGS);
    for (const d of p.data.drafts) for (const c of d.adCopy) {
      if (!c.hook && !c.primaryText && !c.headline) continue;
      await saveLabCreative({ itemId: item.id, hook: c.hook, primaryText: c.primaryText, headline: c.headline, cta: c.cta, language: (languages.has(c.language) ? c.language : "fr") as "fr", platform: "facebook", status: "draft" });
    }
    await audit(user, "ai.create", "product", productId, { angles: rest.length });
    revalidatePath(`/admin/lab/${item.id}`);
    revalidatePath(`/admin/products/${productId}`, "layout");
    return { message: rest.length ? `Saved as drafts: ${rest.length} angle page${rest.length > 1 ? "s" : ""}` : "Draft product created", id: productId, fields: { angles: String(rest.length) } };
  });
}
