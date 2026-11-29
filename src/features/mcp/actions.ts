"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { run, audit, type ActionState } from "@/features/admin/run";
import { assertUser } from "@/lib/auth";
import { currentActor } from "@/lib/actor";
import { firstError, fail } from "@/features/settings/lib";
import { SCOPES } from "./scopes";
import * as tokens from "./tokens";

const input = z.object({
  name: z.string().trim().min(2, "Give the token a name").max(60),
  scopes: z.array(z.enum(SCOPES)).min(1, "Pick at least one scope"),
  days: z.union([z.literal(7), z.literal(30), z.literal(90), z.literal(365), z.null()]),
});

/** Owner only, from a signed-in browser. The secret is returned in `fields.token` exactly once. */
export async function createTokenAction(raw: unknown): Promise<ActionState> {
  return run("owner", async () => {
    if (currentActor()) return fail("Tokens can only be managed from the admin");
    const user = await assertUser("owner");
    const p = input.safeParse(raw);
    if (!p.success) return fail(firstError(p.error));
    const t = await tokens.createToken({ ...p.data, by: user.id });
    await audit(user, "token.create", "api_token", t.id, { name: p.data.name, scopes: p.data.scopes });
    revalidatePath("/admin/ai");
    return { message: "Token created", fields: { token: t.token } };
  });
}

export async function revokeTokenAction(id: unknown): Promise<ActionState> {
  return run("owner", async (user) => {
    if (currentActor()) return fail("Tokens can only be managed from the admin");
    const p = z.string().min(1).max(40).safeParse(id);
    if (!p.success) return fail("Invalid token");
    await tokens.revokeToken(p.data);
    await audit(user, "token.revoke", "api_token", p.data);
    revalidatePath("/admin/ai");
    return { message: "Token revoked" };
  });
}
