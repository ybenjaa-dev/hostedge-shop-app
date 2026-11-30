import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Plus } from "lucide-react";
import { requirePerm } from "@/lib/auth";
import { Badge, PageHeader, Panel } from "@/features/admin/components/ui";
import { DataTable } from "@/features/settings/components/table";
import { getAdminProduct } from "@/features/catalog-admin/queries";
import { angleStats, listAngles } from "@/features/angles/server";
import type { AngleStats } from "@/features/angles/stats";
import { AngleRowActions } from "@/features/angles/components/angle-actions";
import { parseI18n, tr } from "@/lib/i18n-core";

export const metadata = { title: "Angle pages" };

const NONE: AngleStats = { orders: 0, confirmed: 0, delivered: 0 };
const pct = (n: number, of: number) => (of ? ` (${Math.round((n / of) * 100)}%)` : "");

export default async function AnglesPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePerm("products.edit");
  const { id } = await params;
  const d = await getAdminProduct(id);
  if (!d) notFound();
  const [angles, stats] = await Promise.all([listAngles(id), angleStats(id)]);
  const slug = d.p.slug as string;
  const live = d.p.status === "published";
  const view = (s: string, on: boolean) => on ? <Link className="btn btn-ghost btn-sm !px-2" target="_blank" href={`/p/${s}`} aria-label="View in store"><ExternalLink className="size-4" aria-hidden /></Link> : null;
  const cells = (s: AngleStats) => (<><td className="num is-end">{s.orders}</td><td className="num is-end">{s.confirmed}<span className="text-muted">{pct(s.confirmed, s.orders)}</span></td><td className="num is-end">{s.delivered}<span className="text-muted">{pct(s.delivered, s.confirmed)}</span></td></>);
  return (
    <div className="space-y-5">
      <PageHeader title={`Angle pages · ${tr(parseI18n(d.p.name as string), "en") || "Product"}`} sub="Several landing pages, one product: shared price, stock and orders." actions={<>
        <Link className="btn btn-ghost btn-sm" href={`/admin/products/${id}`}><ArrowLeft className="size-4" aria-hidden />Product</Link>
        <Link className="btn btn-primary btn-sm" href={`/admin/products/${id}/angles/new`}><Plus className="size-4" aria-hidden />New angle page</Link>
      </>} />
      {!live && <p className="rounded-xl bg-sunken p-3 text-sm font-medium">The product is a draft, so none of its pages are visible in the store yet.</p>}
      <Panel>
        <DataTable minWidth="46rem" head={["Page", "Status", { label: "Orders", end: true }, { label: "Confirmed", end: true }, { label: "Delivered", end: true }, { label: "", end: true }]}>
          <tr>
            <td><Link className="font-bold hover:underline" href={`/admin/products/${id}`}>Main product page</Link><p className="text-xs text-muted" dir="ltr">/p/{slug}</p></td>
            <td><Badge color={live ? "#16a34a" : "#d97706"}>{live ? "Published" : "Draft"}</Badge></td>
            {cells(stats[""] ?? NONE)}
            <td className="is-end">{view(slug, live)}</td>
          </tr>
          {angles.map((a) => (
            <tr key={a.id}>
              <td><Link className="font-bold hover:underline" href={`/admin/products/${id}/angles/${a.id}`}>{a.name}</Link><p className="text-xs text-muted" dir="ltr">/p/{a.slug}</p></td>
              <td><Badge color={a.status === "published" ? "#16a34a" : "#d97706"}>{a.status === "published" ? "Published" : "Draft"}</Badge></td>
              {cells(stats[a.id] ?? NONE)}
              <td className="is-end"><div className="flex justify-end gap-1">{view(a.slug, live && a.status === "published")}<AngleRowActions id={a.id} name={a.name} status={a.status} /></div></td>
            </tr>
          ))}
        </DataTable>
        <p className="mt-3 text-xs text-muted">An order is counted on the page its order form was sent from. Cart checkouts count on the main page.</p>
      </Panel>
    </div>
  );
}
