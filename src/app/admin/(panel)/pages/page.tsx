import Link from "next/link";
import { asc } from "drizzle-orm";
import { ExternalLink, Pencil, Plus } from "lucide-react";
import { requirePerm } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { parseI18n, tr } from "@/lib/i18n-core";
import { Badge, Empty, FbItem, FilterBar, PageHeader, Stat } from "@/features/admin/components/ui";
import { DataTable, Td } from "@/features/settings/components/table";
import { ActionButton } from "@/features/settings/components/action-button";
import { CopyButton } from "@/features/admin/components/copy-button";
import { deletePage } from "@/features/catalog-admin/pages-actions";
import { Select } from "@/components/ui/select";

export const metadata = { title: "Pages" };

export default async function PagesPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  await requirePerm("pages.edit");
  const sp = await searchParams;
  const all = await getDb().select().from(schema.pages).orderBy(asc(schema.pages.position), asc(schema.pages.slug));
  const q = (sp.q ?? "").trim().toLowerCase();
  const status = sp.status === "published" || sp.status === "draft" ? sp.status : "";
  const rows = all.filter((p) => (!status || (status === "published") === p.published) && (!q || p.slug.includes(q) || tr(p.title, "en").toLowerCase().includes(q) || tr(p.title, "fr").toLowerCase().includes(q)));
  const published = all.filter((p) => p.published).length;
  const newBtn = <Link href="/admin/pages/new" className="btn btn-primary btn-sm"><Plus className="size-4" aria-hidden />New page</Link>;
  return (
    <div className="space-y-5">
      <PageHeader title="Pages" sub="Static pages such as About, Shipping and Returns. Published pages are linked in the storefront footer." actions={newBtn} />
      {all.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Pages" value={all.length} />
          <Stat label="Published" value={published} tone="ok" />
          <Stat label="Drafts" value={all.length - published} />
        </div>
      )}
      {all.length > 0 && (
        <FilterBar>
          <FbItem grow label="Search"><input name="q" defaultValue={sp.q ?? ""} placeholder="Title or slug…" className="field" /></FbItem>
          <FbItem label="Status"><Select name="status" defaultValue={status} className="field"><option value="">All</option><option value="published" data-color="#16a34a">Published</option><option value="draft" data-color="#d97706">Draft</option></Select></FbItem>
        </FilterBar>
      )}
      {all.length === 0 ? <Empty title="No pages yet" hint="Create About, Shipping policy or Terms pages for your store." action={newBtn} />
        : rows.length === 0 ? <Empty title="No page matches" hint="Try another word or clear the status filter." action={<Link href="/admin/pages" className="btn btn-outline btn-sm">Clear filters</Link>} /> : (
        <DataTable minWidth="44rem" head={["Title", "Address", "Languages", "Status", { label: "Order", end: true }, ""]}>
          {rows.map((p) => {
            const titles = parseI18n(p.title), bodies = parseI18n(p.body);
            const langs = Object.keys(titles).filter((l) => titles[l]?.trim());
            const empty = !Object.values(bodies).some((b) => b?.trim());
            return (
              <tr key={p.id}>
                <Td className="font-semibold"><Link href={`/admin/pages/${p.id}`} className="hover:underline">{tr(p.title, "en") || tr(p.title, "fr") || p.slug}</Link>{empty && <span className="mt-0.5 block text-xs font-normal text-danger">No content yet</span>}</Td>
                <Td className="text-muted"><span className="inline-flex items-center gap-1"><code dir="ltr">/page/{p.slug}</code><CopyButton value={`/page/${p.slug}`} label="Copy link" /></span></Td>
                <Td><span className="flex flex-wrap gap-1">{langs.length ? langs.map((l) => <span key={l} className="rounded-md bg-sunken px-1.5 py-0.5 text-[11px] font-bold uppercase">{l}</span>) : <span className="text-muted">—</span>}</span></Td>
                <Td>{p.published ? <Badge color="#16a34a">Published</Badge> : <Badge>Draft</Badge>}</Td>
                <Td end className="num">{p.position}</Td>
                <Td><div className="flex justify-end gap-1">
                  {p.published && <Link href={`/page/${p.slug}`} target="_blank" className="btn btn-ghost btn-sm" aria-label={`View ${p.slug} on the store`}><ExternalLink className="size-4" /></Link>}
                  <Link href={`/admin/pages/${p.id}`} className="btn btn-outline btn-sm"><Pencil className="size-4" aria-hidden />Edit</Link>
                  <ActionButton action={deletePage} fields={{ id: p.id }} confirm={`Delete the page “${p.slug}”?`} className="btn btn-ghost btn-sm text-danger">Delete</ActionButton>
                </div></Td>
              </tr>
            );
          })}
        </DataTable>
      )}
    </div>
  );
}
