/** Calls to the three AI providers an owner can connect. Pure apart from `fetch` (injectable for tests); keys are passed in and never logged. */
export const PROVIDERS = ["anthropic", "openai", "openrouter"] as const;
export type ProviderId = (typeof PROVIDERS)[number];
export const PROVIDER_META: Record<ProviderId, { label: string; keyHint: string; keysUrl: string }> = {
  anthropic: { label: "Anthropic (Claude)", keyHint: "sk-ant-…", keysUrl: "https://platform.claude.com/settings/keys" },
  openai: { label: "OpenAI (GPT)", keyHint: "sk-…", keysUrl: "https://platform.openai.com/api-keys" },
  openrouter: { label: "OpenRouter", keyHint: "sk-or-…", keysUrl: "https://openrouter.ai/settings/keys" },
};

export class AiError extends Error {}

export type Model = { id: string; name: string };
export type Usage = { inputTokens: number | null; outputTokens: number | null; costUsd: number | null };
export type Completion = { data: unknown; usage: Usage; model: string };

const ANTHROPIC_VERSION = "2026-10-21";
const BASE: Record<ProviderId, string> = { anthropic: "https://api.anthropic.com/v1", openai: "https://api.openai.com/v1", openrouter: "https://openrouter.ai/api/v1" };
const headers = (p: ProviderId, key: string): Record<string, string> => ({
  "content-type": "application/json",
  ...(p === "anthropic" ? { "x-api-key": key, "anthropic-version": ANTHROPIC_VERSION } : { authorization: `Bearer ${key}` }),
});

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === "object" ? (v as Json) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** A short, safe reason for a failed call: the provider's own message with anything key-like removed. */
async function failure(p: ProviderId, res: Response): Promise<AiError> {
  let detail = "";
  try { const body = obj(await res.json()); detail = str(obj(body.error).message) || str(body.message); } catch { /* not JSON */ }
  detail = detail.replace(/sk-[A-Za-z0-9_*-]{6,}/g, "[key]").slice(0, 240);
  const label = PROVIDER_META[p].label;
  const why = res.status === 401 || res.status === 403 ? "rejected the API key" : res.status === 402 ? "says the account has no credit" : res.status === 404 ? "does not know this model" : res.status === 429 ? "is rate limiting this key, try again shortly" : res.status >= 500 ? "is unavailable right now" : "refused the request";
  return new AiError(`${label} ${why} (${res.status})${detail ? `: ${detail}` : ""}`);
}

async function call(p: ProviderId, url: string, init: RequestInit, fetcher: typeof fetch, timeoutMs: number): Promise<Response> {
  try {
    return await fetcher(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  } catch (e) {
    if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) throw new AiError(`${PROVIDER_META[p].label} took too long to answer. Try again or pick a faster model.`);
    throw new AiError(`Could not reach ${PROVIDER_META[p].label}`);
  }
}

/** Models the key can use, straight from the provider so the list never goes stale. */
export async function listModels(p: ProviderId, key: string, fetcher: typeof fetch = fetch): Promise<Model[]> {
  const res = await call(p, `${BASE[p]}/models${p === "anthropic" ? "?limit=100" : ""}`, { headers: headers(p, key) }, fetcher, 20_000);
  if (!res.ok) throw await failure(p, res);
  const rows = arr(obj(await res.json()).data).map(obj);
  const models = rows.map((m) => ({ id: str(m.id), name: str(m.display_name) || str(m.name) || str(m.id) })).filter((m) => m.id);
  // OpenAI lists every kind of model on one endpoint: keep the ones that write text
  const usable = p === "openai" ? models.filter((m) => /^(gpt-|o\d|chatgpt-)/.test(m.id) && !/(audio|realtime|image|tts|transcribe|search|embedding|moderation|instruct)/.test(m.id)) : models;
  return p === "anthropic" ? usable : usable.sort((a, b) => a.id.localeCompare(b.id));
}

/** Check a key works. OpenRouter's model list is public, so its key has its own endpoint. */
export async function testKey(p: ProviderId, key: string, fetcher: typeof fetch = fetch): Promise<void> {
  const res = await call(p, p === "openrouter" ? `${BASE[p]}/key` : `${BASE[p]}/models`, { headers: headers(p, key) }, fetcher, 20_000);
  if (!res.ok) throw await failure(p, res);
}

/** Pull the first JSON object out of a text answer (models sometimes wrap it in a code fence or a sentence). */
export function extractJson(text: string): unknown {
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new AiError("The model did not answer with the expected data. Try again or pick another model.");
  try { return JSON.parse(text.slice(start, end + 1)); } catch { throw new AiError("The model's answer was cut off or malformed. Try again."); }
}

export type Ask = { provider: ProviderId; key: string; model: string; system: string; user: string; schema: Json; maxTokens?: number };

/** Claude models whose safety classifiers can decline: the API may re-run a declined request on a fallback model. */
const wantsFallback = (model: string) => /^claude-(opus-5|fable-5|sonnet-5-5)/.test(model);

/** One request, one JSON object back. Optional parameters a model rejects (400) are dropped and the call retried once. */
export async function completeJson(a: Ask, fetcher: typeof fetch = fetch): Promise<Completion> {
  const maxTokens = a.maxTokens ?? 12_000;
  const anthropic = a.provider === "anthropic";
  const body = (extras: boolean): { body: Json; beta?: string } => {
    if (anthropic) {
      const fallback = extras && wantsFallback(a.model);
      return {
        body: { model: a.model, max_tokens: maxTokens, system: a.system, messages: [{ role: "user", content: a.user }], ...(extras ? { output_config: { format: { type: "json_schema", schema: a.schema } } } : {}), ...(fallback ? { fallbacks: "default" } : {}) },
        beta: fallback ? "server-side-fallback-2026-07-01" : undefined,
      };
    }
    return {
      body: {
        model: a.model, messages: [{ role: "system", content: a.system }, { role: "user", content: a.user }],
        ...(a.provider === "openai" ? { max_completion_tokens: maxTokens } : { max_tokens: maxTokens, usage: { include: true } }),
        ...(extras ? { response_format: { type: "json_object" } } : {}),
      },
    };
  };
  const send = (extras: boolean) => {
    const b = body(extras);
    return call(a.provider, `${BASE[a.provider]}/${anthropic ? "messages" : "chat/completions"}`, { method: "POST", headers: { ...headers(a.provider, a.key), ...(b.beta ? { "anthropic-beta": b.beta } : {}) }, body: JSON.stringify(b.body) }, fetcher, 150_000);
  };
  let res = await send(true);
  if (res.status === 400) res = await send(false);
  if (!res.ok) throw await failure(a.provider, res);
  const json = obj(await res.json());
  let text = "";
  if (anthropic) {
    const stop = str(json.stop_reason);
    if (stop === "refusal") throw new AiError("The model declined to write this. Remove sensitive claims from the product data or pick another model.");
    if (stop === "max_tokens") throw new AiError("The answer was too long and got cut off. Ask for fewer languages at once.");
    text = arr(json.content).map(obj).filter((c) => c.type === "text").map((c) => str(c.text)).join("");
  } else {
    const choice = obj(arr(json.choices)[0]);
    if (str(choice.finish_reason) === "length") throw new AiError("The answer was too long and got cut off. Ask for fewer languages at once.");
    const message = obj(choice.message);
    if (str(message.refusal)) throw new AiError("The model declined to write this.");
    text = str(message.content);
  }
  if (!text) throw new AiError("The model returned an empty answer. Try again.");
  const u = obj(json.usage);
  return {
    data: extractJson(text),
    model: str(json.model) || a.model,
    usage: { inputTokens: num(u.input_tokens) ?? num(u.prompt_tokens), outputTokens: num(u.output_tokens) ?? num(u.completion_tokens), costUsd: num(u.cost) },
  };
}
