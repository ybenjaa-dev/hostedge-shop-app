import "server-only";
import { z } from "zod";
import { fileUrl } from "@/lib/storage";
import { getAdminProduct, listAdminProducts, listCategoryOptions, PRODUCT_SORTS, type ProductSort } from "@/features/catalog-admin/queries";
import { bulkProductsAction, saveProductAction } from "@/features/catalog-admin/actions";
import { deleteCategory, saveCategory } from "@/features/catalog-admin/category-actions";
import { listMedia } from "@/features/media/server";
import { slugify } from "@/lib/id";
import { tool, ToolError } from "../protocol";
import { amount, check, created, db, formData, i18n, id, imageSource, money, page, parseJson, storeImage } from "../helpers";

const variant = z.object({ id: z.string().max(40).optional(), name: z.string().min(1).max(80), options: z.record(z.string(), z.string()).optional(), sku: z.string().max(60).optional(), price: amount.nullable().optional(), stock: z.number().int().min(0).max(1_000_000) });
const offer = z.object({ qty: z.number().int().min(2).max(1000), price: amount, label: z.string().max(30).optional(), popular: z.boolean().optional(), image: z.string().optional() });
const productFields = {
  name: i18n.optional(),
  slug: z.string().max(80).optional(),
  short: i18n.optional().describe("Short description per language"),
  description: i18n.optional().describe("Long description per language (simple HTML allowed)"),
  specs: i18n.optional(), seoTitle: i18n.optional(), seoDesc: i18n.optional(),
  price: amount.optional(), compareAt: amount.nullable().optional().describe("Old price shown struck through; null removes it"),
  stock: z.number().int().min(0).max(1_000_000).optional(), trackStock: z.boolean().optional(),
  sku: z.string().max(60).optional(), categoryId: z.string().max(40).optional().describe("Empty string removes the category"),
  status: z.enum(["draft", "published"]).optional(), featured: z.boolean().optional(), bestseller: z.boolean().optional(),
  variants: z.array(variant).max(100).optional().describe("Replaces all variants; keep the id of the ones you keep"),
  offers: z.array(offer).max(6).optional().describe("Replaces all quantity offers"),
  imageKeys: z.array(z.string().max(200)).max(20).optional().describe("Replaces the gallery, in order (keys from the media library)"),
};
type ProductPatch = z.output<z.ZodObject<typeof productFields>>;

/** The admin saves a product as a whole, so a partial change starts from what is stored now. */
async function saveProduct(productId: string | null, patch: ProductPatch): Promise<string> {
  const cur = productId ? await getAdminProduct(productId) : null;
  if (productId && !cur) throw new ToolError("Product not found");
  const p = cur?.p;
  const { major } = await money();
  const links = productId ? (await db().prepare("SELECT linked_id AS id, kind FROM product_links WHERE product_id = ? ORDER BY position").bind(productId).all<{ id: string; kind: string }>()).results : [];
  const text = (key: string, over?: Record<string, string | undefined>) => ({ ...parseJson(p?.[key]), ...(over ?? {}) });
  const variants = patch.variants
    ? patch.variants.map((v) => ({ ...v, options: v.options ?? {}, price: v.price === null || v.price === undefined ? null : String(v.price) }))
    : (cur?.variants ?? []).map((v) => ({ id: v.id, name: v.name, options: parseJson(v.options), sku: v.sku, price: major(v.price), stock: v.stock }));
  const offers = patch.offers
    ? patch.offers.map((o) => ({ ...o, price: String(o.price) }))
    : (cur?.offers ?? []).map((o) => ({ qty: o.qty, price: major(o.price), label: o.label, popular: !!o.popular, image: o.image ?? "" }));
  const images = patch.imageKeys ? patch.imageKeys.map((key) => ({ key })) : (cur?.images ?? []).map((i) => ({ key: i.key, alt: i.alt }));
  const price = patch.price !== undefined ? String(patch.price) : major(p?.price);
  if (price === null) throw new ToolError("price is required");
  const f = formData(
    {
      id: productId,
      slug: patch.slug ?? (p ? String(p.slug) : ""),
      categoryId: patch.categoryId ?? (p?.category_id ? String(p.category_id) : ""),
      sku: patch.sku ?? (p?.sku ? String(p.sku) : ""),
      price,
      compareAt: patch.compareAt === null ? "" : patch.compareAt !== undefined ? String(patch.compareAt) : major(p?.compare_at) ?? "",
      stock: patch.stock ?? Number(p?.stock ?? 0),
      trackStock: patch.trackStock ?? (p ? !!p.track_stock : true),
      status: patch.status ?? (p ? String(p.status) : "draft"),
      featured: patch.featured ?? !!p?.featured,
      bestseller: patch.bestseller ?? !!p?.bestseller,
      offerTemplate: p?.offer_template ? String(p.offer_template) : "",
      variants: JSON.stringify(variants),
      offers: JSON.stringify(offers),
      images: JSON.stringify(images),
      together: JSON.stringify(links.filter((l) => l.kind === "together").map((l) => l.id)),
      addon: JSON.stringify(links.filter((l) => l.kind === "addon").map((l) => l.id)),
    },
    { name: text("name", patch.name), short: text("short_desc", patch.short), long: text("long_desc", patch.description), specs: text("specs", patch.specs), seoTitle: text("seo_title", patch.seoTitle), seoDesc: text("seo_desc", patch.seoDesc) },
  );
  const savedId = await created(() => saveProductAction(undefined, f));
  return savedId || productId!;
}

async function productView(productId: string) {
  const found = await db().prepare("SELECT id FROM products WHERE id = ? OR slug = ?").bind(productId, productId).first<{ id: string }>();
  const full = found ? await getAdminProduct(found.id) : null;
  if (!full) throw new ToolError("Product not found");
  const { p, images, variants, offers } = full;
  const { currency, major } = await money();
  return {
    id: p.id, slug: p.slug, status: p.status, currency,
    name: parseJson(p.name), short: parseJson(p.short_desc), description: parseJson(p.long_desc), specs: parseJson(p.specs),
    price: major(p.price), compareAt: major(p.compare_at), stock: p.stock, trackStock: !!p.track_stock, sku: p.sku, categoryId: p.category_id,
    featured: !!p.featured, bestseller: !!p.bestseller,
    images: images.map((i) => ({ key: i.key, url: fileUrl(i.key) })),
    variants: variants.map((v) => ({ id: v.id, name: v.name, options: parseJson(v.options), sku: v.sku, price: major(v.price), stock: v.stock })),
    offers: offers.map((o) => ({ qty: o.qty, price: major(o.price), label: o.label, popular: !!o.popular })),
  };
}

const categoryFields = { name: i18n.optional(), slug: z.string().max(80).optional(), image: z.string().max(300).optional(), position: z.number().int().min(0).max(9999).optional(), active: z.boolean().optional() };

export const catalogTools = [
  tool("products_list", "read", "List products with price, stock and status.", z.object({ q: z.string().max(80).optional(), status: z.enum(["published", "draft"]).optional(), stock: z.enum(["low", "out"]).optional(), categoryId: z.string().max(40).optional(), sort: z.enum(Object.keys(PRODUCT_SORTS) as [ProductSort, ...ProductSort[]]).optional(), page }), async (a) => {
    const r = await listAdminProducts({ q: a.q, status: a.status, stock: a.stock, category: a.categoryId, sort: a.sort, page: a.page });
    const { currency, major } = await money();
    return { currency, ...r, rows: r.rows.map((x) => ({ ...x, name: parseJson(x.name), category: x.category ? parseJson(x.category) : null, price: major(x.price) })) };
  }),
  tool("products_get", "read", "Everything about one product (by id or slug).", z.object({ id: z.string().min(1).max(80) }), async (a) => productView(a.id)),
  tool("products_create", "write", "Create a product. Needs a name and a price. Created as draft unless status is published.", z.object({ ...productFields, name: i18n, price: amount }), async (a) => productView(await saveProduct(null, a))),
  tool("products_update", "write", "Change some fields of a product (price, stock, texts, variants, offers, gallery, status…). Fields you leave out stay as they are.", z.object({ id, ...productFields }), async ({ id: productId, ...patch }) => productView(await saveProduct(productId, patch))),
  tool("products_set_status", "write", "Publish or unpublish products.", z.object({ ids: z.array(id).min(1).max(100), status: z.enum(["published", "draft"]) }), async (a) => ({ message: check(await bulkProductsAction({ ids: a.ids, op: a.status === "published" ? "publish" : "draft" })).message })),
  tool("products_add_image", "write", "Add one picture to a product's gallery from a URL or base64.", imageSource.extend({ id }), async ({ id: productId, ...src }) => {
    const cur = await getAdminProduct(productId);
    if (!cur) throw new ToolError("Product not found");
    const { key } = await storeImage(src);
    await saveProduct(productId, { imageKeys: [...cur.images.map((i) => i.key).filter((k) => k !== key), key].slice(0, 20) });
    return { key, url: fileUrl(key) };
  }),
  tool("products_delete", "destructive", "Delete products permanently.", z.object({ ids: z.array(id).min(1).max(50) }), async (a) => ({ message: check(await bulkProductsAction({ ids: a.ids, op: "delete" })).message })),

  tool("categories_list", "read", "All categories.", z.object({}), async () => (await db().prepare("SELECT c.id, c.slug, c.name, c.image, c.position, c.active, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS products FROM categories c ORDER BY c.position").all<{ name: string }>()).results.map((c) => ({ ...c, name: parseJson(c.name) }))),
  tool("categories_save", "write", "Create a category (no id) or change one (with id).", z.object({ id: z.string().max(40).optional(), ...categoryFields }), async (a) => {
    const cur = a.id ? await db().prepare("SELECT * FROM categories WHERE id = ?").bind(a.id).first<{ slug: string; name: string; image: string | null; position: number; active: number }>() : null;
    if (a.id && !cur) throw new ToolError("Category not found");
    const name: Record<string, string | undefined> = { ...parseJson(cur?.name), ...a.name };
    const slug = a.slug?.toLowerCase() ?? cur?.slug ?? slugify(name.en || name.fr || name.ar || "category");
    check(await saveCategory(undefined, formData({ id: a.id, slug, image: a.image ?? cur?.image ?? "", position: a.position ?? cur?.position ?? (await listCategoryOptions()).length, active: a.active ?? (cur ? !!cur.active : true) }, { name })));
    return db().prepare("SELECT id, slug FROM categories WHERE slug = ?").bind(slug).first();
  }),
  tool("categories_delete", "destructive", "Delete a category. Its products move to moveTo (a category id) or lose their category.", z.object({ id, moveTo: z.string().max(40).default("") }), async (a) => ({ message: check(await deleteCategory(undefined, formData({ id: a.id, mode: "reassign", reassign: a.moveTo }))).message })),

  tool("media_list", "read", "Pictures in the media library.", z.object({ q: z.string().max(80).optional(), before: z.number().optional().describe("The `next` value of the previous call") }), async (a) => {
    const r = await listMedia({ q: a.q, before: a.before, limit: 40, sync: false });
    return { total: r.total, next: r.next, items: r.items.map((m) => ({ key: m.key, name: m.name, url: fileUrl(m.key), width: m.width, height: m.height })) };
  }),
  tool("media_upload", "write", "Upload a picture to the media library from a URL or base64. Returns its key.", imageSource, async (a) => { const r = await storeImage(a); return { ...r, url: fileUrl(r.key) }; }),
];
