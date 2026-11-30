import { headers } from "next/headers";
import { requireOwner } from "@/lib/auth";
import { PageHeader, Panel } from "@/features/admin/components/ui";
import { listTokens } from "@/features/mcp/tokens";
import { Tabs } from "@/features/settings/components/tabs";
import { AI_TABS } from "@/features/ai/tabs";
import { TokenManager } from "@/features/mcp/components/token-manager";

export const metadata = { title: "AI access" };

export default async function AiAccessPage() {
  await requireOwner();
  const [tokens, h] = await Promise.all([listTokens(), headers()]);
  const host = h.get("host") ?? "your-store.example";
  const url = `${/^(localhost|127\.)/.test(host) ? "http" : "https"}://${host}/api/mcp`;
  return (
    <div className="space-y-5">
      <PageHeader title="AI access" sub="Let an AI agent (Claude Code or any MCP client) work on this store with a token you control." />
      <Tabs base="/admin/ai" current="access" items={AI_TABS} />
      <TokenManager url={url} tokens={tokens} now={Date.now()} />
      <Panel title="Good to know">
        <ul className="list-disc space-y-1.5 ps-5 text-sm text-muted">
          <li>A token acts like a manager: it can never touch settings secrets, team members, tokens, carrier credentials or backups.</li>
          <li>With “read”, the agent can see orders and customer details. Only give it to tools you trust with them.</li>
          <li>Give the smallest scope that does the job, set an expiry, and revoke tokens you no longer use.</li>
          <li>Every change made through a token is written to the activity log with the token’s name.</li>
        </ul>
      </Panel>
    </div>
  );
}
