import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requirePerm } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { getSettings } from "@/lib/settings";
import { tr } from "@/lib/i18n-core";
import { Badge, PageHeader } from "@/features/admin/components/ui";
import { Tabs } from "@/features/settings/components/tabs";
import { one } from "@/features/settings/lib";
import { listProductPicks } from "@/features/catalog-admin/queries";
import { getLabItem } from "@/features/lab/server";
import { STATUS_META } from "@/features/lab/constants";
import { ItemActions } from "@/features/lab/components/inline";
import { Glance } from "@/features/lab/components/glance";
import { PlanForm } from "@/features/lab/components/plan-form";
import { Ads } from "@/features/lab/components/ads";
import { Notes } from "@/features/lab/components/notes";
import { ScorecardForm } from "@/features/lab/components/scorecard";
import { QuickAdd } from "@/features/lab/components/quick-add";
import { Creatives, Links } from "@/features/lab/components/entries";
import { LabMedia } from "@/features/lab/components/media";
import { Results } from "@/features/lab/components/numbers";
import { EconomicsForm } from "@/features/lab/components/economics-form";
import { Checklist } from "@/features/lab/components/checklist";

export const metadata = { title: "Product Lab" };

export default async function LabItemPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePerm("lab.view");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [item, s] = await Promise.all([getLabItem(id), getSettings()]);
  if (!item) notFound();
  const canEdit = can(user.role, "lab.edit");
  const tabs = [
    { id: "overview", label: "Overview" }, { id: "ads", label: `Ads (${item.adList.length})` }, { id: "notes", label: `Notes (${item.noteList.length})` }, { id: "score", label: "Score" },
    { id: "links", label: `Links (${item.linkList.length})` }, { id: "media", label: `Media (${item.assets.length})` }, { id: "creatives", label: `Ad copy (${item.creativeList.length})` },
    { id: "economics", label: "Economics" }, { id: "results", label: `Results (${item.results.length})` }, { id: "checklist", label: "Checklist" }, { id: "store", label: "Plan & product" },
  ];
  const tab = tabs.some((t) => t.id === one(sp.tab)) ? one(sp.tab) : "overview";
  const lang = s.store.defaultLang;
  const products = canEdit && tab === "store" ? (await listProductPicks()).map((p) => ({ id: p.id, name: tr(p.name, lang) })) : [];
  return (
    <div>
      <Link href="/admin/lab" className="mb-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-bold text-muted hover:text-ink"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />Product Lab</Link>
      <PageHeader title={item.name} sub={item.niche || undefined} actions={<>
        <Badge color={STATUS_META[item.status].color}>{STATUS_META[item.status].label}</Badge>
        {item.archivedAt && <Badge>Archived</Badge>}
        <Link className="btn btn-outline btn-sm" href={`/admin/lab?view=compare&ids=${item.id}`}>Compare</Link>
        {item.product && <Link className="btn btn-outline btn-sm" href={`/admin/products/${item.product.id}`}>Open product ({item.product.status})</Link>}
        {canEdit && <ItemActions id={item.id} name={item.name} linked={!!item.product} canCreate={can(user.role, "products.edit")} archived={!!item.archivedAt} />}
      </>} />
      <Tabs base={`/admin/lab/${item.id}`} current={tab} items={tabs} />
      {canEdit && ["ads", "links", "notes", "media"].includes(tab) && <div className="mb-4"><QuickAdd itemId={item.id} /></div>}
      {tab === "overview" && <Glance item={item} currency={s.store.currency} canEdit={canEdit} />}
      {tab === "ads" && <Ads itemId={item.id} ads={item.adList} canEdit={canEdit} />}
      {tab === "notes" && <Notes itemId={item.id} notes={item.noteList} canEdit={canEdit} />}
      {tab === "score" && <ScorecardForm key={JSON.stringify(item.scorecard)} itemId={item.id} initial={item.scorecard} canEdit={canEdit} />}
      {tab === "links" && <Links itemId={item.id} links={item.linkList} canEdit={canEdit} />}
      {tab === "media" && <LabMedia itemId={item.id} assets={item.assets} canEdit={canEdit} />}
      {tab === "creatives" && <Creatives itemId={item.id} creatives={item.creativeList} canEdit={canEdit} />}
      {tab === "economics" && <EconomicsForm itemId={item.id} economics={item.economics} currency={s.store.currency} canEdit={canEdit} />}
      {tab === "results" && <Results itemId={item.id} results={item.results} economics={item.economics} currency={s.store.currency} canEdit={canEdit} today={new Date().toISOString().slice(0, 10)} />}
      {tab === "checklist" && <Checklist key={JSON.stringify(item.checklist)} itemId={item.id} initial={item.checklist} canEdit={canEdit} />}
      {tab === "store" && <PlanForm key={`${item.productId}:${item.startDate}:${item.endDate}`} canEdit={canEdit} products={products} item={{ id: item.id, startDate: item.startDate ?? "", endDate: item.endDate ?? "", productId: item.product?.id ?? "" }} />}
    </div>
  );
}
