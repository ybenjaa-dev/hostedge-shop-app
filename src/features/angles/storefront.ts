import "server-only";
import type { Metadata } from "next";
import { getEnv } from "@/lib/env";
import { ensureSchema } from "@/db/ensure-schema";
import { applyAngle, parseContent, parseOrder, slugFromPageUrl } from "./content";

type Row = { id: string; slug: string; content: string; image_order: string; parent: string };

/** A published angle of a published product. */
async function findAngle(slug: string): Promise<Row | null> {
  await ensureSchema();
  return getEnv().DB.prepare("SELECT a.id, a.slug, a.content, a.image_order, p.slug AS parent FROM product_angles a JOIN products p ON p.id = a.product_id WHERE a.slug = ? AND a.status = 'published' AND p.status = 'published'").bind(slug).first<Row>();
}

/**
 * Used by every theme's `getProduct`: a normal product slug loads as before (no extra query); otherwise the slug may be
 * an angle page, which is the same product (price, stock, orders) with its own words and picture order.
 * Angle pages are not products, so shop listings, search and the sitemap never include them.
 */
export async function withAngle<T extends Parameters<typeof applyAngle>[0]>(slug: string, load: (slug: string) => Promise<T | null>): Promise<T | null> {
  const product = await load(slug);
  if (product) return product;
  const angle = await findAngle(slug);
  if (!angle) return null;
  const parent = await load(angle.parent);
  return parent && applyAngle(parent, { slug: angle.slug, content: parseContent(angle.content), imageOrder: parseOrder(angle.image_order) });
}

/** Angle pages point search engines at the main product page and stay out of the index. */
export async function angleMetadata(slug: string): Promise<Metadata> {
  const angle = await findAngle(slug);
  return angle ? { robots: { index: false, follow: true }, alternates: { canonical: `/p/${angle.parent}` } } : {};
}

/** Remember which angle page an order came from (the page the order form was submitted on). */
export async function attributeOrder(orderId: string, referer: string | null): Promise<void> {
  const slug = slugFromPageUrl(referer);
  if (!slug) return;
  await getEnv().DB.prepare("UPDATE orders SET angle_id = (SELECT a.id FROM product_angles a JOIN order_items i ON i.product_id = a.product_id WHERE a.slug = ? AND i.order_id = ? LIMIT 1) WHERE id = ? AND angle_id IS NULL").bind(slug, orderId, orderId).run();
}
