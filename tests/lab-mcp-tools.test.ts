import { describe, expect, it, vi } from "vitest";
import { handleRpc, type RpcContext } from "@/features/mcp/protocol";

const actions = vi.hoisted(() => ({ calls: [] as [string, unknown][] }));
vi.mock("server-only", () => ({}));
vi.mock("@/features/lab/research-actions", () => {
  const record = (name: string) => async (input: unknown) => { actions.calls.push([name, input]); return { ok: true, message: "ok", id: "new1" }; };
  return Object.fromEntries(["addAdFromTextAction", "appendNoteAction", "bulkItemsAction", "duplicateItemAction", "fetchAdLandingAction", "quickAddAction", "saveAdAction", "saveNoteAction", "saveScoreAction"].map((n) => [n, record(n)]));
});
vi.mock("@/features/lab/actions", () => ({ removeEntryAction: async () => ({ ok: true, message: "Removed" }) }));
vi.mock("@/features/lab/server", () => ({ getLabItem: async () => null, listLabItems: async () => [], searchLabNotes: async () => [] }));
vi.mock("../src/features/mcp/tools/lab", () => ({ itemView: async () => ({}) }));
vi.mock("../src/features/mcp/helpers", async () => {
  const { ToolError } = await import("@/features/mcp/protocol");
  return { money: async () => ({ currency: "MAD" }), check: (s: { error?: string }) => { if (s.error) throw new ToolError(s.error); return s; } };
});

const { labResearchTools } = await import("@/features/mcp/tools/lab-research");
const ctx = (scopes: RpcContext["scopes"]): RpcContext => ({ serverName: "shop", tools: labResearchTools, scopes, invoke: (t, a) => t.handler(a as never) });
const call = async (name: string, args: unknown, scopes: RpcContext["scopes"] = ["read", "write", "destructive"]) =>
  (await handleRpc({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, ctx(scopes)))!.result as { isError?: boolean; content: { text: string }[] };

describe("lab research MCP tools", () => {
  it("lists tools by scope with JSON schemas", async () => {
    const list = async (scopes: RpcContext["scopes"]) => ((await handleRpc({ jsonrpc: "2.0", id: 1, method: "tools/list" }, ctx(scopes)))!.result as { tools: { name: string }[] }).tools.map((t) => t.name);
    const read = await list(["read"]);
    expect(read).toEqual(expect.arrayContaining(["lab_get_full_item", "lab_compare", "lab_search", "lab_notes_list", "lab_ads_list"]));
    expect(read).not.toContain("lab_note_save");
    expect(await list(["read", "write"])).not.toContain("lab_note_delete");
    expect((await list(["read", "write", "destructive"])).length).toBe(labResearchTools.length);
  });
  it("refuses writes without the scope and bad arguments", async () => {
    expect((await call("lab_note_save", { itemId: "a", title: "x" }, ["read"])).isError).toBe(true);
    expect((await call("lab_set_score", { itemId: "a", scores: { demand: { score: 9 } } })).isError).toBe(true);
    expect((await call("lab_compare", { ids: ["only-one"] })).isError).toBe(true);
    expect(actions.calls).toEqual([]);
  });
  it("passes writes to the shared actions", async () => {
    expect((await call("lab_note_save", { itemId: "a", type: "learning", title: "x" })).content[0]!.text).toContain("new1");
    expect(actions.calls.at(-1)).toEqual(["saveNoteAction", { itemId: "a", type: "learning", title: "x" }]);
  });
  it("previews pasted ad text without saving", async () => {
    const before = actions.calls.length;
    const r = await call("lab_ad_from_text", { itemId: "a", text: "Library ID: 1234567890\nStarted running on Nov 3, 2026", dryRun: true });
    expect(JSON.parse(r.content[0]!.text).parsed).toMatchObject({ libraryId: "1234567890", startDate: "2026-11-03" });
    expect(actions.calls.length).toBe(before);
  });
  it("reports a missing product plainly", async () => {
    const r = await call("lab_ads_list", { itemId: "nope" });
    expect(r.isError).toBe(true);
    expect(r.content[0]!.text).toContain("not found");
  });
});
