import "server-only";
import { getSettings } from "@/lib/settings";
import { toMajorString } from "@/lib/money";
import { slugify, newId } from "@/lib/id";
import { getEnv } from "@/lib/env";
import { saveProductAction } from "@/features/catalog-admin/actions";
import { LabError, saveLabItem, type LabFull } from "./server";

type Words = Partial<Record<"name" | "shortDesc" | "longDesc" | "seoTitle" | "seoDesc", Partial<Record<string, string>>>>;
const FIELD = { name: "name", shortDesc: "short", longDesc: "long", seoTitle: "seoTitle", seoDesc: "seoDesc" } as const;

/** A draft store product from a lab item (name, price, pictures, and words when given), linked to it. Returns the product id. */
export async function createDraftProduct(item: LabFull, words: Words = {}): Promise<string> {
  const s = await getSettings();
  let slug = slugify(words.name?.[s.store.defaultLang] || words.name?.fr || item.name) || slugify(item.name);
  if (await getEnv().DB.prepare("SELECT 1 AS x FROM products WHERE slug = ? UNION ALL SELECT 1 FROM product_angles WHERE slug = ?").bind(slug, slug).first()) slug = `${slug}-${newId(4)}`;
  const f = new FormData();
  for (const [key, field] of Object.entries(FIELD) as [keyof typeof FIELD, string][]) for (const [lang, value] of Object.entries(words[key] ?? {})) if (value) f.set(`${field}.${lang}`, value);
  if (![...f.keys()].some((k) => k.startsWith("name."))) f.set(`name.${s.store.defaultLang}`, item.name);
  f.set("slug", slug);
  f.set("price", toMajorString(item.economics.sellPrice, s.store.currency));
  f.set("status", "draft");
  f.set("stock", "0");
  f.set("trackStock", "1");
  f.set("images", JSON.stringify(item.assets.filter((a) => a.kind === "image").slice(0, 8).map((a) => ({ key: a.ref }))));
  let productId = "";
  try {
    const r = await saveProductAction(undefined, f);
    if (r?.error) throw new LabError(r.error);
    productId = r?.id ?? "";
  } catch (e) {
    // a successful create redirects to the new product: take the id from there
    const digest = e && typeof e === "object" && "digest" in e ? String(e.digest) : "";
    productId = /\/admin\/products\/([a-z0-9]+)/.exec(digest)?.[1] ?? "";
    if (!productId) throw e;
  }
  if (!productId) throw new LabError("The product could not be created");
  await saveLabItem({ id: item.id, productId });
  return productId;
}
