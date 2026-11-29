import { ensureLangs } from "@/lib/languages";
import { rateLimit, ipFromRequest } from "@/lib/ratelimit";
import { logActivity } from "@/lib/auth";
import { runAsActor, type Actor } from "@/lib/actor";
import { clearMemo } from "@/lib/mem-cache";
import { getSettings } from "@/lib/settings";
import { handleRpc, rpcError, PROTOCOL_VERSIONS } from "@/features/mcp/protocol";
import { bearerToken, originAllowed } from "@/features/mcp/scopes";
import { verifyToken } from "@/features/mcp/tokens";
import { TOOLS } from "@/features/mcp/tools";

const MAX_BODY = 8 * 1024 * 1024; // a 5 MB picture in base64 plus the envelope
const NO_STORE = { "Cache-Control": "no-store" };
const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) => Response.json(body, { status, headers: { ...NO_STORE, ...headers } });

/** Streamable HTTP, stateless: no server-initiated stream and no session to end. */
const methodNotAllowed = () => new Response(null, { status: 405, headers: { Allow: "POST", ...NO_STORE } });
export const GET = methodNotAllowed;
export const DELETE = methodNotAllowed;

export async function POST(req: Request) {
  if (!originAllowed(req.headers.get("origin"), req.url)) return reply(rpcError(null, -32000, "Origin not allowed"), 403);
  const version = req.headers.get("mcp-protocol-version");
  if (version && !(PROTOCOL_VERSIONS as readonly string[]).includes(version)) return reply(rpcError(null, -32000, "Unsupported protocol version"), 400);

  const ip = ipFromRequest(req);
  const secret = bearerToken(req.headers.get("authorization"));
  const token = secret ? await verifyToken(secret) : null;
  if (!token) {
    const guard = await rateLimit(`mcp:bad:${ip}`, 20, 600);
    return reply(rpcError(null, -32001, "Missing or invalid access token"), guard.ok ? 401 : 429, { "WWW-Authenticate": 'Bearer realm="store-mcp"' });
  }
  const limit = await rateLimit(`mcp:${token.id}`, 120, 60);
  if (!limit.ok) return reply(rpcError(null, -32000, "Too many requests"), 429, { "Retry-After": String(limit.retryAfter) });

  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return reply(rpcError(null, -32600, "Request too large"), 413);
  const raw = await req.text();
  if (raw.length > MAX_BODY) return reply(rpcError(null, -32600, "Request too large"), 413);
  let msg: unknown;
  try { msg = JSON.parse(raw); } catch { return reply(rpcError(null, -32700, "Parse error"), 400); }

  // "staff" = the manager role: everything day to day, never settings, team, tokens, carriers' credentials or backups.
  const actor: Actor = { id: `mcp:${token.id}`, name: `MCP · ${token.name}`, role: "staff" };
  const res = await runAsActor(actor, async () => {
    await ensureLangs();
    const s = await getSettings();
    return handleRpc(msg, {
      serverName: s.store.name || "store",
      tools: TOOLS,
      scopes: token.scopes,
      invoke: async (t, args) => {
        const out = await t.handler(args as never);
        if (t.scope !== "read") { clearMemo(); await logActivity(actor, `mcp.${t.name}`, "mcp", token.id); }
        return out;
      },
    });
  });
  return res ? reply(res) : new Response(null, { status: 202, headers: NO_STORE });
}
