import "server-only";
import { getEnv } from "@/lib/env";
import { ensureSchema } from "@/db/ensure-schema";
import { newId, slugify } from "@/lib/id";
import { sanitizeHtml } from "@/lib/rich-text";
import { ANGLE_FIELDS, parseBrief, parseContent, parseOrder, type AngleBrief, type AngleContent } from "./content";
import { countStats, type AngleStats } from "./stats";
import type { AngleInput } from "./schema";

export class AngleError extends Error {}

export type Angle = { id: string; productId: string; labItemId: string | null; name: string; slug: string; status: "draft" | "published"; content: AngleContent; imageOrder: string[]; brief: AngleBrief; createdAt: number; updatedAt: number };
type Row = { id: string; product_id: string; lab_item_id: string | null; name: string; slug: string; status: "draft" | "published"; content: string; image_order: string; brief: string; created_at: number; updated_at: number };

const toAngle = (r: Row): Angle => ({ id: r.id, productId: r.product_id, labItemId: r.lab_item_id, name: r.name, slug: r.slug, status: r.status, content: parseContent(r.content), imageOrder: parseOrder(r.image_order), brief: parseBrief(r.brief), createdAt: r.created_at, updatedAt: r.updated_at });
const db = async () => { await ensureSchema(); return getEnv().DB; };

export async function listAngles(productId: string): Promise<Angle[]> {
  const r = await (await db()).prepare("SELECT * FROM product_angles WHERE product_id = ? ORDER BY created_at").bind(productId).all<Row>();
  return r.results.map(toAngle);
}
export async function getAngle(id: string): Promise<Angle | null> {
  const r = await (await db()).prepare("SELECT * FROM product_angles WHERE id = ?").bind(id).first<Row>();
  return r ? toAngle(r) : null;
}

/** A slug no product and no other angle uses. */
async function freeSlug(wanted: string, own: string | null): Promise<string> {
  const d = await db();
  const base = slugify(wanted).slice(0, 90) || "angle";
  for (let n = 0; n < 5; n++) {
    const slug = n === 0 ? base : `${base}-${newId(4)}`;
    const taken = await d.prepare("SELECT 1 AS x FROM products WHERE slug = ? UNION ALL SELECT 1 FROM product_angles WHERE slug = ? AND id != ?").bind(slug, slug, own ?? "").first();
    if (!taken) return slug;
  }
  return `${base}-${newId(8)}`;
}

export async function saveAngle(input: AngleInput): Promise<{ id: string; productId: string; slug: string }> {
  const d = await db();
  const prev = input.id ? await getAngle(input.id) : null;
  if (input.id && !prev) throw new AngleError("Angle page not found");
  const productId = prev?.productId ?? input.productId;
  const product = await d.prepare("SELECT slug FROM products WHERE id = ?").bind(productId).first<{ slug: string }>();
  if (!product) throw new AngleError("Product not found");
  const id = prev?.id ?? newId();
  const wanted = input.slug?.trim() || prev?.slug || `${product.slug}-${input.name}`;
  const slug = wanted === prev?.slug ? prev.slug : await freeSlug(wanted, id);
  const content = prev?.content ?? parseContent({});
  if (input.content) for (const f of ANGLE_FIELDS) {
    const next = input.content[f];
    if (next === undefined) continue;
    content[f] = Object.fromEntries(Object.entries(next).map(([l, v]) => [l, f === "longDesc" ? sanitizeHtml(v ?? "") : (v ?? "").trim()]).filter(([, v]) => v));
  }
  const vals = [input.name, slug, input.status ?? prev?.status ?? "draft", JSON.stringify(content), JSON.stringify(input.imageOrder ?? prev?.imageOrder ?? []), JSON.stringify(input.brief ?? prev?.brief ?? parseBrief({}))] as const;
  const now = Date.now();
  if (prev) await d.prepare("UPDATE product_angles SET name=?, slug=?, status=?, content=?, image_order=?, brief=?, updated_at=? WHERE id=?").bind(...vals, now, id).run();
  else await d.prepare("INSERT INTO product_angles (name, slug, status, content, image_order, brief, id, product_id, lab_item_id, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)").bind(...vals, id, productId, input.labItemId ?? null, now, now).run();
  return { id, productId, slug };
}

export async function setAngleStatus(id: string, status: "draft" | "published"): Promise<Angle> {
  const angle = await getAngle(id);
  if (!angle) throw new AngleError("Angle page not found");
  await (await db()).prepare("UPDATE product_angles SET status = ?, updated_at = ? WHERE id = ?").bind(status, Date.now(), id).run();
  return { ...angle, status };
}

export async function deleteAngle(id: string): Promise<Angle> {
  const angle = await getAngle(id);
  if (!angle) throw new AngleError("Angle page not found");
  await (await db()).prepare("DELETE FROM product_angles WHERE id = ?").bind(id).run();
  return angle;
}

/** Orders of one product split by the page they came from; key "" is the main product page. */
export async function angleStats(productId: string): Promise<Record<string, AngleStats>> {
  const r = await (await db()).prepare("SELECT COALESCE(o.angle_id, '') AS angle, o.status AS status, COUNT(*) AS n FROM orders o WHERE o.id IN (SELECT order_id FROM order_items WHERE product_id = ?) GROUP BY 1, 2").bind(productId).all<{ angle: string; status: string; n: number }>();
  return countStats(r.results);
}
