"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { run, audit, type ActionState } from "@/features/admin/run";
import { assertUser } from "@/lib/auth";
import { currentActor } from "@/lib/actor";
import { rateLimit } from "@/lib/ratelimit";
import { fail, firstError } from "@/features/settings/lib";
import { readConfig, writeConfig } from "./config";
import { AiError, listModels, PROVIDERS, testKey, type ProviderId } from "./providers";

const provider = z.enum(PROVIDERS);

/** Owner only, from a signed-in browser (never through an agent token). */
async function owner(fn: (user: Awaited<ReturnType<typeof assertUser>>) => Promise<ActionState>): Promise<ActionState> {
  return run("owner", async () => {
    if (currentActor()) return fail("AI keys can only be managed from the admin");
    const user = await assertUser("owner");
    try { return await fn(user); } catch (e) { if (e instanceof AiError) return fail(e.message); throw e; }
  });
}
const done = () => revalidatePath("/admin/ai", "layout");

export async function saveAiKeyAction(raw: unknown): Promise<ActionState> {
  return owner(async (user) => {
    const p = z.object({ provider, key: z.string().trim().min(10, "That key looks too short").max(300).regex(/^\S+$/, "A key has no spaces") }).safeParse(raw);
    if (!p.success) return fail(firstError(p.error));
    await testKey(p.data.provider, p.data.key);
    const c = await readConfig();
    c.keys[p.data.provider] = p.data.key;
    await writeConfig(c);
    await audit(user, "ai.key.save", "ai", p.data.provider);
    done();
    return { message: "Key saved and checked" };
  });
}

export async function removeAiKeyAction(raw: unknown): Promise<ActionState> {
  return owner(async (user) => {
    const p = provider.safeParse(raw);
    if (!p.success) return fail("Unknown provider");
    const c = await readConfig();
    delete c.keys[p.data];
    if (c.provider === p.data) { c.provider = null; c.model = ""; }
    await writeConfig(c);
    await audit(user, "ai.key.remove", "ai", p.data);
    done();
    return { message: "Key removed" };
  });
}

const keyFor = async (p: ProviderId) => {
  const key = (await readConfig()).keys[p];
  if (!key) throw new AiError("Add a key for this provider first");
  return key;
};

export async function testAiKeyAction(raw: unknown): Promise<ActionState> {
  return owner(async () => {
    const p = provider.parse(raw);
    if (!(await rateLimit(`ai-test:${p}`, 20, 600)).ok) return fail("Too many tests, wait a few minutes");
    await testKey(p, await keyFor(p));
    return { message: "Connection works" };
  });
}

export async function aiModelsAction(raw: unknown): Promise<ActionState> {
  return owner(async () => {
    const p = provider.parse(raw);
    const models = await listModels(p, await keyFor(p));
    return { fields: { models: JSON.stringify(models) } };
  });
}

export async function setAiModelAction(raw: unknown): Promise<ActionState> {
  return owner(async (user) => {
    const p = z.object({ provider, model: z.string().trim().min(1).max(160) }).safeParse(raw);
    if (!p.success) return fail("Pick a model");
    await keyFor(p.data.provider);
    const c = await readConfig();
    await writeConfig({ ...c, provider: p.data.provider, model: p.data.model });
    await audit(user, "ai.model.set", "ai", p.data.provider, { model: p.data.model });
    done();
    return { message: "Default model saved" };
  });
}
