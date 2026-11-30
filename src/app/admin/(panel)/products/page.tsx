import { requirePerm } from "@/lib/auth";
import Link from "next/link";
import { Plus, Upload } from "lucide-react";
import { getProductCounts, listAdminProducts, listCategoryOptions } from "@/features/catalog-admin/queries";
import { getSettings } from "@/lib/settings";
import { tr } from "@/lib/i18n-core";
import { PageHeader, Empty, Pager, FilterBar, FbItem } from "@/features/admin/components/ui";
import { ExportButton } from "@/features/admin/components/export-button";
import { ProductsTable } from "@/features/catalog-admin/products-table";
import { Select } from "@/components/ui/select";

export const metadata = { title: "Products" };

const hrefWith = (sp: Record<string, string | undefined>, over: Record<string, string>) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...sp, ...over, page: "" })) if (v) u.set(k, v);
  const q = u.toString();
  return q ? `/admin/products?${q}` : "/admin/products";
};

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePerm("products.view");
  const sp = await searchParams;
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const [{ rows, total, perPage }, cats, s, counts] = await Promise.all([listAdminProducts({ q: sp.q, status: sp.status, category: sp.category, stock: sp.stock, sort: sp.sort, page }), listCategoryOptions(), getSettings(), getProductCounts()]);
  const catOpts = cats.map((c) => ({ id: c.id, label: tr(c.name, "en") }));
  return (
    <>
      <PageHeader title="Products" sub={`${total} product${total === 1 ? "" : "s"}`} actions={<>
        <Link href="/admin/products/import" className="btn btn-outline btn-sm"><Upload className="size-4" />Import CSV</Link>
        <ExportButton href="/admin/products/export" />
        <Link href="/admin/products/new" className="btn btn-primary btn-sm"><Plus className="size-4" />New product</Link></>} />
      <nav className="mb-3 flex flex-wrap gap-2" aria-label="Quick filters">
        {([["", "All", counts.total], ["published", "Published", counts.published], ["draft", "Draft", counts.draft]] as const).map(([v, label, n]) => (
          <Link key={label} href={hrefWith(sp, { status: v, stock: "" })} aria-current={!sp.stock && (sp.status ?? "") === v ? "page" : undefined} className="fchip">{label}<span className="num">{n}</span></Link>
        ))}
        <Link href={hrefWith(sp, { stock: "low", status: "" })} aria-current={sp.stock === "low" ? "page" : undefined} className="fchip">Low stock<span className="num">{counts.low}</span></Link>
        <Link href={hrefWith(sp, { stock: "out", status: "" })} aria-current={sp.stock === "out" ? "page" : undefined} className={`fchip ${counts.out > 0 ? "fchip-danger" : ""}`}>Out of stock<span className="num">{counts.out}</span></Link>
      </nav>
      <FilterBar actions={<><button className="btn btn-primary">Filter</button>{(sp.q || sp.status || sp.category || sp.stock || sp.sort) && <Link href="/admin/products" className="btn btn-ghost">Clear</Link>}</>}>
        <FbItem grow><input name="q" defaultValue={sp.q} placeholder="Search name, SKU…" aria-label="Search" className="field" /></FbItem>
        <FbItem><Select name="status" defaultValue={sp.status ?? ""} aria-label="Status" className="field"><option value="">Any status</option><option value="published" data-color="#16a34a">Published</option><option value="draft" data-color="#d97706">Draft</option></Select></FbItem>
        <FbItem><Select name="category" defaultValue={sp.category ?? ""} aria-label="Category" className="field"><option value="">All categories</option>{catOpts.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select></FbItem>
        <FbItem><Select name="sort" defaultValue={sp.sort ?? ""} aria-label="Sort by" className="field">
          <option value="">Recently updated</option><option value="newest">Newest first</option><option value="name">Name A–Z</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="stock_asc">Stock: low to high</option><option value="stock_desc">Stock: high to low</option>
        </Select></FbItem>
        {sp.stock && <input type="hidden" name="stock" value={sp.stock} />}
      </FilterBar>
      {rows.length === 0 ? (sp.q || sp.status || sp.category || sp.stock
        ? <Empty title="No products match" hint="Try a different search or clear the filters." action={<Link href="/admin/products" className="btn btn-outline btn-sm">Clear filters</Link>} />
        : <Empty title="No products yet" hint="Create your first product or import a CSV." action={<Link href="/admin/products/new" className="btn btn-primary btn-sm">New product</Link>} />) : <ProductsTable rows={rows} currency={s.store.currency} categories={catOpts} />}
      <Pager page={page} pages={Math.max(1, Math.ceil(total / perPage))} base="/admin/products" params={sp} />
    </>
  );
}
