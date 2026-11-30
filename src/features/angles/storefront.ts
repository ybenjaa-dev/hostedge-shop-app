import "server-only";
import type { Metadata } from "next";
import { cache } from "react";
import { headers } from "next/headers";
import { getEnv } from "@/lib/env";
import { ensureSchema } from "@/db/ensure-schema";
import { applyAngle, parseContent, parseOrder, orderPageSlugs } from "./content";

type Row = { id: string; slug: string; content: string; image_order: string; parent: string };

/** A published angle of a published product. */
const findAngle = cache(async (slug: string): Promise<Row | null> => {
  await ensureSchema();
  return getEnv().DB.prepare("SELECT a.id, a.slug, a.content, a.image_order, p.slug AS parent FROM product_angles a JOIN products p ON p.id = a.product_id WHERE a.slug = ? AND a.status = 'published' AND p.status = 'published'").bind(slug).first<Row>();
});

export const isAngleSlug = async (slug: string) => !!(await findAngle(slug));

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
  if (!angle) return {};
  const h = await headers();
  const host = h.get("host");
  const path = `/p/${angle.parent}`;
  return { robots: { index: false, follow: true }, alternates: { canonical: host ? `${h.get("x-forwarded-proto") ?? "https"}://${host}${path}` : path } };
}

/** Remember which angle page an order came from. Only an angle of a product that is in the order can be credited. */
export async function attributeOrder(orderId: string, referer: string | null, cookie?: string | null): Promise<void> {
  for (const slug of orderPageSlugs(referer, cookie)) {
    await getEnv().DB.prepare("UPDATE orders SET angle_id = (SELECT a.id FROM product_angles a JOIN order_items i ON i.product_id = a.product_id WHERE a.slug = ? AND i.order_id = ? LIMIT 1) WHERE id = ? AND angle_id IS NULL").bind(slug, orderId, orderId).run();
  }
}
