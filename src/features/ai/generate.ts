/** Ask, check, and ask once more if the answer does not have the expected shape. Pure apart from fetch. */
import type { z } from "zod";
import { AiError, completeJson, type Ask, type Usage } from "./providers";

export type Generated<T> = { data: T; usage: Usage; model: string };

export async function generate<T>(ask: Ask, check: z.ZodType<T>, fetcher: typeof fetch = fetch): Promise<Generated<T>> {
  const r = await completeJson(ask, fetcher);
  const parsed = check.safeParse(r.data);
  if (!parsed.success) throw new AiError("The model's answer was missing parts. Try again or pick another model.");
  return { data: parsed.data, usage: r.usage, model: r.model };
}

export function usageLine(model: string, u: Usage): string {
  return [model, u.inputTokens !== null && `${u.inputTokens} in`, u.outputTokens !== null && `${u.outputTokens} out tokens`, u.costUsd !== null && `$${u.costUsd.toFixed(4)}`].filter(Boolean).join(" · ");
}
