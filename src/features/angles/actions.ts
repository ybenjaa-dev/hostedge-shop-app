"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { run, audit, fd, fdI18n, type ActionState } from "@/features/admin/run";
import { fail, firstError } from "@/features/settings/lib";
import { angleId, angleInput } from "./schema";
import * as angles from "./server";

const refresh = (productId: string) => { revalidatePath(`/admin/products/${productId}`, "layout"); };

async function guarded(fn: (user: Parameters<Parameters<typeof run>[1]>[0]) => Promise<ActionState>): Promise<ActionState> {
  return run("products.edit", async (user) => {
    try { return await fn(user); } catch (e) { if (e instanceof angles.AngleError) return fail(e.message); throw e; }
  });
}

export async function saveAngleAction(input: unknown): Promise<ActionState> {
  return guarded(async (user) => {
    const p = angleInput.safeParse(input);
    if (!p.success) return fail(firstError(p.error));
    const r = await angles.saveAngle(p.data);
    await audit(user, p.data.id ? "angle.update" : "angle.create", "product", r.productId, { angle: r.slug });
    refresh(r.productId);
    return { message: p.data.id ? "Angle page saved" : "Angle page created", id: r.id };
  });
}

/** The editor's form (language fields submit as `name.fr`, pictures as a JSON list). */
export async function saveAngleFormAction(_p: ActionState, form: FormData): Promise<ActionState> {
  let order: unknown = [];
  try { order = JSON.parse(fd(form, "imageOrder") || "[]"); } catch { /* keep empty */ }
  return saveAngleAction({
    id: fd(form, "id") || undefined, productId: fd(form, "productId"), name: fd(form, "angleName"), slug: fd(form, "slug"), status: fd(form, "status") === "published" ? "published" : "draft",
    content: { name: fdI18n(form, "title"), shortDesc: fdI18n(form, "short"), longDesc: fdI18n(form, "long"), seoTitle: fdI18n(form, "seoTitle"), seoDesc: fdI18n(form, "seoDesc") },
    imageOrder: order,
  });
}

export async function setAngleStatusAction(input: unknown): Promise<ActionState> {
  return guarded(async (user) => {
    const p = z.object({ id: angleId, status: z.enum(["draft", "published"]) }).safeParse(input);
    if (!p.success) return fail("Unknown angle page");
    const a = await angles.setAngleStatus(p.data.id, p.data.status);
    await audit(user, `angle.${p.data.status === "published" ? "publish" : "unpublish"}`, "product", a.productId, { angle: a.slug });
    refresh(a.productId);
    return { message: p.data.status === "published" ? "Published" : "Back to draft", id: a.id };
  });
}

export async function deleteAngleAction(input: unknown): Promise<ActionState> {
  return guarded(async (user) => {
    const p = angleId.safeParse(input);
    if (!p.success) return fail("Unknown angle page");
    const a = await angles.deleteAngle(p.data);
    await audit(user, "angle.delete", "product", a.productId, { angle: a.slug });
    refresh(a.productId);
    return { message: "Angle page deleted" };
  });
}
