import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { handleRpc, tool, ToolError, type RpcContext } from "@/features/mcp/protocol";
import { bearerToken, originAllowed, parseScopes, tokenUsable } from "@/features/mcp/scopes";
import { assertPublicUrl, fetchPublic, FetchBlocked } from "@/features/mcp/safe-fetch";

const tools = [
  tool("read_it", "read", "r", z.object({ n: z.number().default(1) }), async (a) => ({ n: a.n })),
  tool("write_it", "write", "w", z.object({ name: z.string().min(1) }), async () => { throw new ToolError("nope"); }),
  tool("drop_it", "destructive", "d", z.object({}), async () => ({})),
];
const ctx = (scopes: RpcContext["scopes"]): RpcContext => ({ serverName: "shop", tools, scopes, invoke: (t, a) => t.handler(a as never) });
const call = (method: string, params?: unknown, scopes: RpcContext["scopes"] = ["read"]) => handleRpc({ jsonrpc: "2.0", id: 1, method, params }, ctx(scopes));
const result = (r: Awaited<ReturnType<typeof call>>) => r?.result as { protocolVersion?: string; tools?: { name: string; inputSchema: { type: string } }[]; isError?: boolean; content?: { text: string }[] };

describe("MCP JSON-RPC", () => {
  it("negotiates the protocol version", async () => {
    expect(result(await call("initialize", { protocolVersion: "2025-06-18" })).protocolVersion).toBe("2025-06-18");
    expect(result(await call("initialize", { protocolVersion: "1999-01-01" })).protocolVersion).toBe("2025-11-25");
  });
  it("answers ping, stays silent on notifications and rejects junk", async () => {
    expect((await call("ping"))?.result).toEqual({});
    expect(await handleRpc({ jsonrpc: "2.0", method: "notifications/initialized" }, ctx(["read"]))).toBeNull();
    expect((await handleRpc([{}], ctx(["read"])))?.error?.code).toBe(-32600);
    expect((await call("nothing/here"))?.error?.code).toBe(-32601);
  });
  it("lists only what the token may use, with JSON schemas", async () => {
    const list = result(await call("tools/list")).tools!;
    expect(list.map((t) => t.name)).toEqual(["read_it"]);
    expect(list[0]!.inputSchema.type).toBe("object");
    expect(result(await call("tools/list", {}, ["read", "write", "destructive"])).tools).toHaveLength(3);
  });
  it("enforces scopes without running the tool", async () => {
    const invoke = vi.fn();
    const r = await handleRpc({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "drop_it" } }, { ...ctx(["read", "write"]), invoke });
    expect(result(r).isError).toBe(true);
    expect(invoke).not.toHaveBeenCalled();
  });
  it("validates arguments and reports tool errors as results", async () => {
    expect(result(await call("tools/call", { name: "read_it", arguments: { n: "x" } })).isError).toBe(true);
    expect(result(await call("tools/call", { name: "read_it" })).content![0]!.text).toBe('{"n":1}');
    expect(result(await call("tools/call", { name: "write_it", arguments: { name: "a" } }, ["write"])).content![0]!.text).toBe("nope");
    expect((await call("tools/call", { name: "missing" }))?.error?.code).toBe(-32602);
  });
});

describe("MCP tokens", () => {
  it("reads only well-formed bearer tokens", () => {
    const t = `hes_${"a".repeat(43)}`;
    expect(bearerToken(`Bearer ${t}`)).toBe(t);
    expect(bearerToken(t)).toBeNull();
    expect(bearerToken("Bearer hello")).toBeNull();
    expect(bearerToken(null)).toBeNull();
  });
  it("refuses revoked, expired and scopeless tokens", () => {
    const base = { revokedAt: null, expiresAt: null, scopes: "read,write" };
    expect(tokenUsable(base, 100)).toBe(true);
    expect(tokenUsable({ ...base, revokedAt: 1 }, 100)).toBe(false);
    expect(tokenUsable({ ...base, expiresAt: 100 }, 100)).toBe(false);
    expect(tokenUsable({ ...base, scopes: "admin" }, 100)).toBe(false);
    expect(parseScopes("destructive,read,bogus")).toEqual(["read", "destructive"]);
  });
  it("accepts no Origin or its own, nothing else", () => {
    expect(originAllowed(null, "https://shop.example/api/mcp")).toBe(true);
    expect(originAllowed("https://shop.example", "https://shop.example/api/mcp")).toBe(true);
    expect(originAllowed("https://evil.example", "https://shop.example/api/mcp")).toBe(false);
    expect(originAllowed("null", "https://shop.example/api/mcp")).toBe(false);
  });
});

describe("SSRF guard", () => {
  it.each([
    "http://example.com/a.jpg", "https://localhost/a", "https://127.0.0.1/a", "https://2130706433/a", "https://0x7f000001/a", "https://[::1]/a",
    "https://169.254.169.254/latest", "https://192.168.1.4/a", "https://intranet/a", "https://db.internal/a", "https://printer.local/a",
    "https://user:pw@example.com/a", "https://example.com:8080/a", "file:///etc/passwd", "not a url",
  ])("blocks %s", (u) => expect(() => assertPublicUrl(u)).toThrow(FetchBlocked));
  it("allows a normal https address", () => expect(assertPublicUrl("https://cdn.example.com/p.webp").hostname).toBe("cdn.example.com"));
  it("re-checks redirects and caps the size", async () => {
    const redirect = (async () => new Response(null, { status: 302, headers: { location: "https://127.0.0.1/x" } })) as typeof fetch;
    await expect(fetchPublic("https://example.com/a", 10, redirect)).rejects.toThrow(FetchBlocked);
    const big = (async () => new Response(new Uint8Array(20))) as typeof fetch;
    await expect(fetchPublic("https://example.com/a", 10, big)).rejects.toThrow("File too large");
    expect((await fetchPublic("https://example.com/a", 100, big)).length).toBe(20);
  });
});
