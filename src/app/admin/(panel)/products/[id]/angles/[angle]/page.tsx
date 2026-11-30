import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { requirePerm } from "@/lib/auth";
import { PageHeader, Panel } from "@/features/admin/components/ui";
import { Tabs } from "@/features/settings/components/tabs";
import { CopyButton } from "@/features/admin/components/copy-button";
import { getAdminProduct } from "@/features/catalog-admin/queries";
import { listAngles } from "@/features/angles/server";
import { orderImages, parseContent } from "@/features/angles/content";
import { AngleForm } from "@/features/angles/components/angle-form";

export const metadata = { title: "Angle page" };

export default async function AnglePage({ params }: { params: Promise<{ id: string; angle: string }> }) {
  await requirePerm("products.edit");
  const { id, angle } = await params;
  const d = await getAdminProduct(id);
  if (!d) notFound();
  const all = await listAngles(id);
  const current = all.find((a) => a.id === angle);
  if (!current && angle !== "new") notFound();
  const images = d.images.map((i) => ({ id: i.id, key: i.key }));
  const base = `/admin/products/${id}/angles`;
  return (
    <div className="space-y-5">
      <PageHeader title={current?.name ?? "New angle page"} actions={<>
        <Link className="btn btn-ghost btn-sm" href={base}><ArrowLeft className="size-4" aria-hidden />All pages</Link>
        {current?.status === "published" && d.p.status === "published" && <Link target="_blank" className="btn btn-outline btn-sm" href={`/p/${current.slug}`}><ExternalLink className="size-4" aria-hidden />View in store</Link>}
      </>} />
      {all.length > 0 && <Tabs label="Angle pages" base={base} current={angle} items={[...all.map((a) => ({ id: a.id, label: a.name, href: `${base}/${a.id}` })), { id: "new", label: "+ New", href: `${base}/new` }]} />}
      {current && current.brief.adCopy.length > 0 && (
        <Panel title="Ad copy for this angle">
          <ul className="grid gap-3 lg:grid-cols-2">
            {current.brief.adCopy.map((c, i) => (
              <li key={i} className="rounded-xl border border-line p-3 text-sm" dir="auto">
                <div className="flex items-start justify-between gap-2"><p className="text-xs font-bold uppercase text-muted" dir="ltr">{c.language}</p><CopyButton value={[c.hook, c.primaryText, c.headline, c.cta].filter(Boolean).join("\n\n")} label="Copy ad" /></div>
                <p className="font-bold">{c.hook}</p><p className="mt-1 whitespace-pre-line">{c.primaryText}</p><p className="mt-1 font-semibold">{c.headline}</p>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <AngleForm key={current?.updatedAt ?? "new"} data={{
        id: current?.id ?? "", productId: id, name: current?.name ?? "", slug: current?.slug ?? "", status: current?.status ?? "draft",
        content: current?.content ?? parseContent({}), images: orderImages(images, current?.imageOrder ?? []),
      }} />
    </div>
  );
}
