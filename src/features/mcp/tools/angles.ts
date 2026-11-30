import "server-only";
import { z } from "zod";
import { deleteAngleAction, saveAngleAction, setAngleStatusAction } from "@/features/angles/actions";
import { angleId, angleInput } from "@/features/angles/schema";
import { angleStats, getAngle, listAngles } from "@/features/angles/server";
import { tool, ToolError } from "../protocol";
import { check } from "../helpers";

const productId = z.string().min(1).max(40);

export const angleTools = [
  tool("angle_pages_list", "read", "Angle landing pages of a product (same product, price, stock and orders) with orders, confirmed and delivered per page.", z.object({ productId }), async (a) => {
    const [pages, stats] = await Promise.all([listAngles(a.productId), angleStats(a.productId)]);
    return { mainPage: stats[""] ?? null, angles: pages.map((p) => ({ id: p.id, name: p.name, url: `/p/${p.slug}`, status: p.status, stats: stats[p.id] ?? null })) };
  }),
  tool("angle_page_get", "read", "One angle page with its texts, picture order and ad copy.", z.object({ id: angleId }), async (a) => {
    const angle = await getAngle(a.id);
    if (!angle) throw new ToolError("Angle page not found");
    return angle;
  }),
  tool("angle_page_save", "write", "Create (no id) or update an angle page. content holds per-language fields {fr,ar,en} for name, shortDesc, longDesc (HTML, sanitised), seoTitle, seoDesc; empty fields keep the product's text. Use only true claims.", angleInput.omit({ status: true }), async (a) => {
    const r = check(await saveAngleAction(a));
    return { id: r.id, message: r.message };
  }),
  tool("angle_page_set_status", "write", "Publish or unpublish an angle page.", z.object({ id: angleId, status: z.enum(["draft", "published"]) }), async (a) => ({ message: check(await setAngleStatusAction(a)).message })),
  tool("angle_page_delete", "destructive", "Delete an angle page. The product and its orders stay.", z.object({ id: angleId }), async (a) => ({ message: check(await deleteAngleAction(a.id)).message })),
];
