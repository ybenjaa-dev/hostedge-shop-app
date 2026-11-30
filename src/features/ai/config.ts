import "server-only";
import { z } from "zod";
import { decryptJson, encryptJson } from "@/lib/crypto";
import { getRaw, setRaw } from "@/lib/settings";
import { getInstallSecret } from "@/features/orders/service";
import { AiError, PROVIDERS, type ProviderId } from "./providers";

/** The word "secret" in the row name keeps it out of backup exports; the value is AES-GCM encrypted on top. */
export const AI_SETTINGS_KEY = "ai_provider_secrets";

const stored = z.object({
  keys: z.partialRecord(z.enum(PROVIDERS), z.string()).default({}),
  provider: z.enum(PROVIDERS).nullable().default(null),
  model: z.string().default(""),
});
export type AiConfig = z.infer<typeof stored>;

export async function readConfig(): Promise<AiConfig> {
  const raw = await getRaw(AI_SETTINGS_KEY);
  if (!raw) return stored.parse({});
  try { return stored.parse(await decryptJson(raw, await getInstallSecret())); } catch { return stored.parse({}); }
}
export async function writeConfig(c: AiConfig): Promise<void> {
  await setRaw(AI_SETTINGS_KEY, await encryptJson(c, await getInstallSecret()));
}

export type AiStatus = { providers: Record<ProviderId, { connected: boolean; last4: string }>; provider: ProviderId | null; model: string; ready: boolean };

/** What the browser may know: which providers are connected and the last four characters of each key. */
export function toStatus(c: AiConfig): AiStatus {
  const providers = Object.fromEntries(PROVIDERS.map((p) => [p, { connected: !!c.keys[p], last4: c.keys[p]?.slice(-4) ?? "" }])) as AiStatus["providers"];
  return { providers, provider: c.provider, model: c.model, ready: !!(c.provider && c.model && c.keys[c.provider]) };
}
export const aiStatus = async () => toStatus(await readConfig());

export async function activeModel(): Promise<{ provider: ProviderId; model: string; key: string }> {
  const c = await readConfig();
  const key = c.provider ? c.keys[c.provider] : undefined;
  if (!c.provider || !c.model || !key) throw new AiError("No AI model is set up yet. The store owner can add one under AI access → AI providers.");
  return { provider: c.provider, model: c.model, key };
}
