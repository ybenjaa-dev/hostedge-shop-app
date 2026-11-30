import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { Empty, PageHeader } from "@/features/admin/components/ui";
import { getLabItem } from "@/features/lab/server";
import { aiStatus } from "@/features/ai/config";
import { AiWizard } from "@/features/ai/components/wizard";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Create with AI" };

export default async function CreateWithAi({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePerm("lab.edit");
  const { id } = await params;
  if (!can(user.role, "products.edit")) notFound();
  const [item, ai, s] = await Promise.all([getLabItem(id), aiStatus(), getSettings()]);
  if (!item) notFound();
  return (
    <div className="space-y-5">
      <PageHeader title="Create with AI" sub={item.name} />
      {ai.ready ? <AiWizard itemId={item.id} linked={item.product ? { id: item.product.id, name: item.product.name } : null} model={ai.model} storeLangs={s.store.langs} />
        : <Empty title="Connect an AI model first" hint={user.role === "owner" ? "Add your Claude, GPT or OpenRouter key and pick a model." : "Ask the store owner to add an AI key."} action={user.role === "owner" ? <Link className="btn btn-primary btn-sm" href="/admin/ai/providers">Set up AI providers</Link> : <Link className="btn btn-outline btn-sm" href={`/admin/lab/${item.id}`}>Back</Link>} />}
    </div>
  );
}
