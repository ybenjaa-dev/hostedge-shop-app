import "server-only";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { run, audit, type ActionState } from "@/features/admin/run";
import { firstError, fail } from "@/features/settings/lib";
import { LabError } from "./server";

export const refreshLab = (id?: string) => { revalidatePath("/admin/lab"); if (id) revalidatePath(`/admin/lab/${id}`); };

export type Who = { name: string; kind: "user" | "ai" };

/** One place for: permission, validation, readable errors, audit and refresh. */
export async function mutate<T>(schema: z.ZodType<T>, input: unknown, action: string, fn: (v: T, who: Who) => Promise<{ id?: string; itemId: string; message: string }>): Promise<ActionState> {
  return run("lab.edit", async (user) => {
    const p = schema.safeParse(input);
    if (!p.success) return fail(firstError(p.error));
    try {
      const r = await fn(p.data, { name: user.name, kind: user.id.startsWith("mcp:") ? "ai" : "user" });
      await audit(user, action, "lab", r.itemId);
      refreshLab(r.itemId);
      return { message: r.message, id: r.id ?? r.itemId };
    } catch (e) {
      if (e instanceof LabError) return fail(e.message);
      throw e;
    }
  });
}
