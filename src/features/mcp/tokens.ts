import "server-only";
import { getEnv } from "@/lib/env";
import { ensureSchema } from "@/db/ensure-schema";
import { randomToken, sha256Hex } from "@/lib/crypto";
import { newId } from "@/lib/id";
import { TOKEN_PREFIX, parseScopes, tokenUsable, type Scope } from "./scopes";

export type ApiTokenInfo = { id: string; name: string; hint: string; scopes: string; expiresAt: number | null; revokedAt: number | null; lastUsedAt: number | null; createdAt: number };
const COLS = "id, name, hint, scopes, expires_at AS expiresAt, revoked_at AS revokedAt, last_used_at AS lastUsedAt, created_at AS createdAt";

export async function listTokens(): Promise<ApiTokenInfo[]> {
  await ensureSchema();
  return (await getEnv().DB.prepare(`SELECT ${COLS} FROM api_tokens ORDER BY created_at DESC LIMIT 100`).all<ApiTokenInfo>()).results;
}

/** Returns the secret once; only its hash is kept. */
export async function createToken(input: { name: string; scopes: Scope[]; days: number | null; by: string }): Promise<{ id: string; token: string }> {
  await ensureSchema();
  const token = `${TOKEN_PREFIX}${randomToken(32)}`;
  const id = newId();
  const now = Date.now();
  await getEnv().DB.prepare("INSERT INTO api_tokens (id, name, token_hash, hint, scopes, expires_at, created_by, created_at) VALUES (?,?,?,?,?,?,?,?)")
    .bind(id, input.name, await sha256Hex(token), token.slice(-4), input.scopes.join(","), input.days ? now + input.days * 86400_000 : null, input.by, now).run();
  return { id, token };
}

export async function revokeToken(id: string) {
  await ensureSchema();
  await getEnv().DB.prepare("UPDATE api_tokens SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL").bind(Date.now(), id).run();
}

export async function verifyToken(token: string): Promise<{ id: string; name: string; scopes: Scope[] } | null> {
  await ensureSchema();
  const db = getEnv().DB;
  const row = await db.prepare(`SELECT ${COLS} FROM api_tokens WHERE token_hash = ?`).bind(await sha256Hex(token)).first<ApiTokenInfo>();
  const now = Date.now();
  if (!row || !tokenUsable(row, now)) return null;
  if (!row.lastUsedAt || now - row.lastUsedAt > 60_000) await db.prepare("UPDATE api_tokens SET last_used_at = ? WHERE id = ?").bind(now, row.id).run();
  return { id: row.id, name: row.name, scopes: parseScopes(row.scopes) };
}
