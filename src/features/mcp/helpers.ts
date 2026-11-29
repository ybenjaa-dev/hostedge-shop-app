import "server-only";
import { z } from "zod";
import { getEnv } from "@/lib/env";
import { getSettings } from "@/lib/settings";
import { toMajorString } from "@/lib/money";
import { saveMedia } from "@/features/media/server";
import { currentActor } from "@/lib/actor";
import { MAX_UPLOAD } from "@/lib/storage";
import type { ActionState } from "@/features/admin/run";
import { ToolError } from "./protocol";
import { fetchPublic, FetchBlocked } from "./safe-fetch";

export const db = () => getEnv().DB;
export const id = z.string().min(1).max(40).describe("Record id");
export const i18n = z.object({ ar: z.string().optional(), fr: z.string().optional(), en: z.string().optional() }).describe("Text per language");
export const amount = z.number().min(0).max(10_000_000);
export const page = z.number().int().min(1).max(10_000).default(1);

export const parseJson = (raw: unknown): Record<string, string> => {
  try { const v: unknown = JSON.parse(String(raw ?? "{}")); return v && typeof v === "object" ? (v as Record<string, string>) : {}; } catch { return {}; }
};

export async function money() {
  const currency = (await getSettings()).store.currency;
  return { currency, major: (v: unknown) => (v === null || v === undefined ? null : toMajorString(Number(v), currency)) };
}

/** Result of an admin server action, as a value or a tool error. */
export function check(state: ActionState): NonNullable<ActionState> {
  if (!state || state.error) throw new ToolError(state?.error ?? "The change was rejected");
  return state;
}

/** Some admin actions finish a create by redirecting to the new record: take the id from there. */
export async function created(fn: () => Promise<ActionState>): Promise<string> {
  try {
    return check(await fn()).id ?? "";
  } catch (e) {
    const digest = e && typeof e === "object" && "digest" in e ? String(e.digest) : "";
    const found = /^NEXT_REDIRECT;[a-z]+;\/admin\/[a-z]+\/([a-z0-9]+)/.exec(digest)?.[1];
    if (found) return found;
    throw e;
  }
}

export function formData(fields: Record<string, string | number | boolean | null | undefined>, translated: Record<string, Record<string, string | undefined>> = {}): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) if (v !== null && v !== undefined && v !== false) f.set(k, v === true ? "1" : String(v));
  for (const [k, map] of Object.entries(translated)) for (const [lang, v] of Object.entries(map)) if (v) f.set(`${k}.${lang}`, v);
  return f;
}

export const imageSource = z.object({
  url: z.string().max(1000).optional().describe("Public https address of a JPEG, PNG, WebP or AVIF picture (5 MB max)"),
  base64: z.string().max(7_200_000).optional().describe("Alternative to url: the file as base64"),
  name: z.string().max(160).optional(),
});

/** Put a picture from a URL or base64 into the media library; returns its file key. */
export async function storeImage(src: z.output<typeof imageSource>): Promise<{ key: string; duplicate: boolean }> {
  if (!src.url === !src.base64) throw new ToolError("Give exactly one of url or base64");
  let bytes: Uint8Array;
  try {
    if (src.url) bytes = await fetchPublic(src.url, MAX_UPLOAD);
    else bytes = Uint8Array.from(atob(src.base64!.replace(/^data:[^,]+,/, "").replace(/\s/g, "")), (c) => c.charCodeAt(0));
  } catch (e) {
    throw new ToolError(e instanceof FetchBlocked ? e.message : "Could not read the picture");
  }
  const f = new FormData();
  f.set("file", new File([bytes as BlobPart], src.name || "image"));
  f.set("name", src.name || src.url?.split("/").pop()?.split("?")[0] || "image");
  const r = await saveMedia(f, currentActor()?.id ?? null);
  if (!r.ok) throw new ToolError(r.error);
  return { key: r.media.key, duplicate: r.duplicate };
}
