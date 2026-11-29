"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { run, audit, type ActionState } from "@/features/admin/run";
import { assertUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { toMajorString } from "@/lib/money";
import { slugify, newId } from "@/lib/id";
import { getEnv } from "@/lib/env";
import { firstError, fail } from "@/features/settings/lib";
import { saveProductAction } from "@/features/catalog-admin/actions";
import { assetInput, checklistInput, creativeInput, itemInput, linkInput, removeInput, resultInput } from "./schema";
import * as lab from "./server";

const refreshLab = (id?: string) => { revalidatePath("/admin/lab"); if (id) revalidatePath(`/admin/lab/${id}`); };

/** One place for: permission, validation, readable errors, audit and refresh. */
async function mutate<T>(schema: z.ZodType<T>, input: unknown, action: string, fn: (v: T) => Promise<{ id?: string; itemId: string; message: string }>): Promise<ActionState> {
  return run("lab.edit", async (user) => {
    const p = schema.safeParse(input);
    if (!p.success) return fail(firstError(p.error));
    try {
      const r = await fn(p.data);
      await audit(user, action, "lab", r.itemId);
      refreshLab(r.itemId);
      return { message: r.message, id: r.id ?? r.itemId };
    } catch (e) {
      if (e instanceof lab.LabError) return fail(e.message);
      throw e;
    }
  });
}

export async function saveItemAction(input: unknown) {
  return mutate(itemInput, input, "lab.item.save", async (v) => { const id = await lab.saveLabItem(v); return { itemId: id, id, message: v.id ? "Saved" : "Added to the lab" }; });
}
export async function deleteItemAction(itemId: unknown) {
  return mutate(z.string().min(1).max(40), itemId, "lab.item.delete", async (id) => { await lab.deleteLabItem(id); return { itemId: id, message: "Deleted" }; });
}
export async function addLinkAction(input: unknown) {
  return mutate(linkInput, input, "lab.link.add", async (v) => ({ itemId: v.itemId, id: await lab.addLabLink(v), message: "Link added" }));
}
export async function addAssetAction(input: unknown) {
  return mutate(assetInput, input, "lab.asset.add", async (v) => ({ itemId: v.itemId, id: await lab.addLabAsset(v), message: "Added" }));
}
export async function saveCreativeAction(input: unknown) {
  return mutate(creativeInput, input, "lab.creative.save", async (v) => ({ itemId: v.itemId, id: await lab.saveLabCreative(v), message: "Creative saved" }));
}
export async function addResultAction(input: unknown) {
  return mutate(resultInput, input, "lab.result.add", async (v) => ({ itemId: v.itemId, id: await lab.addLabResult(v), message: "Results logged" }));
}
export async function saveChecklistAction(input: unknown) {
  return mutate(checklistInput, input, "lab.checklist.save", async (v) => { await lab.saveLabChecklist(v); return { itemId: v.itemId, message: "Checklist saved" }; });
}
export async function removeEntryAction(input: unknown) {
  return mutate(removeInput, input, "lab.entry.remove", async (v) => { await lab.removeLabEntry(v); return { itemId: v.itemId, message: "Removed" }; });
}

/** Make a draft store product from a lab item (name, price, notes, pictures) and link the two. Returns the product id. */
export async function createProductFromItemAction(itemId: string): Promise<ActionState> {
  return run("lab.edit", async () => {
    await assertUser("products.edit");
    const item = await lab.getLabItem(z.string().min(1).max(40).parse(itemId));
    if (!item) return fail("Product Lab item not found");
    if (item.product) return fail("This item is already linked to a store product");
    const s = await getSettings();
    const lang = s.store.defaultLang;
    let slug = slugify(item.name);
    if (await getEnv().DB.prepare("SELECT 1 AS x FROM products WHERE slug = ?").bind(slug).first()) slug = `${slug}-${newId(4)}`;
    const f = new FormData();
    f.set(`name.${lang}`, item.name);
    f.set("slug", slug);
    f.set("price", toMajorString(item.economics.sellPrice, s.store.currency));
    f.set("status", "draft");
    f.set("stock", "0");
    f.set("trackStock", "1");
    f.set("images", JSON.stringify(item.assets.filter((a) => a.kind === "image").slice(0, 8).map((a) => ({ key: a.ref }))));
    let productId = "";
    try {
      const r = await saveProductAction(undefined, f);
      if (r?.error) return fail(r.error);
      productId = r?.id ?? "";
    } catch (e) {
      const digest = e && typeof e === "object" && "digest" in e ? String(e.digest) : "";
      productId = /\/admin\/products\/([a-z0-9]+)/.exec(digest)?.[1] ?? "";
      if (!productId) throw e;
    }
    if (!productId) return fail("The product could not be created");
    await lab.saveLabItem({ id: item.id, productId });
    refreshLab(item.id);
    return { message: "Draft product created", id: productId };
  });
}
