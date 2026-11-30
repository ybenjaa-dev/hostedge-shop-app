"use server";
import { z } from "zod";
import { run, type ActionState } from "@/features/admin/run";
import { assertUser } from "@/lib/auth";
import { fail } from "@/features/settings/lib";
import { assetInput, checklistInput, creativeInput, itemInput, linkInput, removeInput, resultInput } from "./schema";
import * as lab from "./server";
import { createDraftProduct } from "./draft-product";
import { mutate, refreshLab } from "./mutate";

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

/** Make a draft store product from a lab item (name, price, pictures) and link the two. Returns the product id. */
export async function createProductFromItemAction(itemId: string): Promise<ActionState> {
  return run("lab.edit", async () => {
    await assertUser("products.edit");
    const item = await lab.getLabItem(z.string().min(1).max(40).parse(itemId));
    if (!item) return fail("Product Lab item not found");
    if (item.product) return fail("This item is already linked to a store product");
    try {
      const productId = await createDraftProduct(item);
      refreshLab(item.id);
      return { message: "Draft product created", id: productId };
    } catch (e) {
      if (e instanceof lab.LabError) return fail(e.message);
      throw e;
    }
  });
}
