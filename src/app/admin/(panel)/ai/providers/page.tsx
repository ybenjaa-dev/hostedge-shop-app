import { requireOwner } from "@/lib/auth";
import { PageHeader } from "@/features/admin/components/ui";
import { Tabs } from "@/features/settings/components/tabs";
import { aiStatus } from "@/features/ai/config";
import { ProviderSettings } from "@/features/ai/components/provider-settings";
import { AI_TABS } from "@/features/ai/tabs";

export const metadata = { title: "AI providers" };

export default async function AiProvidersPage() {
  await requireOwner();
  return (
    <div className="space-y-5">
      <PageHeader title="AI providers" sub="Connect your own Claude, GPT or OpenRouter key to write product angles and pages." />
      <Tabs base="/admin/ai" current="providers" items={AI_TABS} />
      <ProviderSettings status={await aiStatus()} />
    </div>
  );
}
