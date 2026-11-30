import { Tabs } from "@/features/settings/components/tabs";
import Link from "next/link";
import { and, desc, eq, like, or, sql, type SQL } from "drizzle-orm";
import { Check, CheckCheck, EyeOff, Star, Trash2 } from "lucide-react";
import { requirePerm } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { tr } from "@/lib/i18n-core";
import { AdminForm } from "@/features/admin/components/admin-form";
import { Field } from "@/features/admin/components/fields";
import { Badge, Empty, FbItem, FilterBar, PageHeader, Pager, Panel, Stat } from "@/features/admin/components/ui";
import { ActionButton } from "@/features/settings/components/action-button";
import { one, pageNum } from "@/features/settings/lib";
import { addReview, approveAllPendingReviews, deleteReview, setReviewStatus } from "@/features/catalog-admin/review-actions";
import { Select } from "@/components/ui/select";

export const metadata = { title: "Reviews" };
const PER = 25;
const FILTERS = [["pending", "Pending"], ["approved", "Approved"], ["hidden", "Hidden"], ["all", "All"]] as const;
const COLORS = { pending: "#d97706", approved: "#16a34a", hidden: "#64748b" } as const;

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePerm("reviews.moderate");
  const sp = await searchParams;
  const status = FILTERS.some((f) => f[0] === one(sp.status)) ? one(sp.status) : "pending";
  const q = one(sp.q).trim().slice(0, 60);
  const rating = ["1", "2", "3", "4", "5"].includes(one(sp.rating)) ? Number(one(sp.rating)) : 0;
  const productId = one(sp.product).slice(0, 40);
  const page = pageNum(sp.page);
  const db = getDb();
  const R = schema.reviews;
  const conds: (SQL | undefined)[] = [status === "all" ? undefined : eq(R.status, status as "pending" | "approved" | "hidden")];
  if (q) conds.push(or(like(R.body, `%${q}%`), like(R.name, `%${q}%`), like(R.city, `%${q}%`)));
  if (rating) conds.push(eq(R.rating, rating));
  if (productId) conds.push(eq(R.productId, productId));
  const where = and(...conds);
  const [rows, total, counts, prods, avg] = await Promise.all([
    db.select({ r: R, product: schema.products.name }).from(R).leftJoin(schema.products, eq(schema.products.id, R.productId)).where(where).orderBy(desc(R.createdAt)).limit(PER).offset((page - 1) * PER),
    db.select({ n: sql<number>`count(*)` }).from(R).where(where).get(),
    db.select({ s: R.status, n: sql<number>`count(*)` }).from(R).groupBy(R.status),
    db.select({ id: schema.products.id, name: schema.products.name }).from(schema.products).orderBy(schema.products.slug).limit(500),
    db.select({ avg: sql<number>`coalesce(avg(${R.rating}), 0)` }).from(R).where(eq(R.status, "approved")).get(),
  ]);
  const cnt = Object.fromEntries(counts.map((c) => [c.s, c.n]));
  const hasFilter = !!(q || rating || productId);
  const keep = { q, rating: rating ? String(rating) : "", product: productId };
  return (
    <div>
      <PageHeader title="Reviews" sub="Moderate customer reviews before they appear in the store." actions={(cnt.pending ?? 0) > 0 ? <ActionButton action={approveAllPendingReviews} confirm={`Approve all ${cnt.pending} pending reviews? They will appear in the store.`} className="btn btn-primary btn-sm"><CheckCheck className="size-4" aria-hidden />Approve all pending ({cnt.pending})</ActionButton> : undefined} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Average rating" value={avg?.avg ? avg.avg.toFixed(1) : "—"} sub="approved reviews" /><Stat label="Pending" value={cnt.pending ?? 0} sub="waiting for you" tone={cnt.pending ? "danger" : undefined} />
        <Stat label="Approved" value={cnt.approved ?? 0} tone="ok" /><Stat label="Hidden" value={cnt.hidden ?? 0} />
      </div>
      <Tabs base="/admin/reviews" label="Filter reviews" current={status} items={FILTERS.map(([id, label]) => ({ id, href: `/admin/reviews?${new URLSearchParams({ status: id, ...Object.fromEntries(Object.entries(keep).filter(([, v]) => v)) })}`, label: <>{label}{id !== "all" && <span className="num ms-1.5 rounded-full bg-sunken px-1.5 text-xs">{cnt[id] ?? 0}</span>}</> }))} />
      <Panel className="mb-6">
        <details data-keep-open>
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-bold"><Star className="size-4" aria-hidden />Add a review manually</summary>
          <div className="mt-4"><AdminForm action={addReview} submitLabel="Add review" resetOnSuccess>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Product" htmlFor="rv-prod"><Select id="rv-prod" name="productId" required className="field" defaultValue=""><option value="" disabled>Choose…</option>{prods.map((p) => <option key={p.id} value={p.id}>{tr(p.name, "en") || p.id}</option>)}</Select></Field>
              <Field label="Rating" htmlFor="rv-rate"><Select id="rv-rate" name="rating" className="field" defaultValue="5">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)} ({n})</option>)}</Select></Field>
              <Field label="Customer name" htmlFor="rv-name"><input id="rv-name" name="name" required maxLength={80} className="field" /></Field>
              <Field label="City" htmlFor="rv-city"><input id="rv-city" name="city" maxLength={80} className="field" /></Field>
            </div>
            <Field label="Review" htmlFor="rv-body"><textarea id="rv-body" name="body" required rows={3} maxLength={2000} className="field" /></Field>
          </AdminForm></div>
        </details>
      </Panel>
      <FilterBar hidden={{ status }} actions={<><button className="btn btn-primary">Filter</button>{hasFilter && <Link href={`/admin/reviews?status=${status}`} className="btn btn-outline">Clear</Link>}</>}>
        <FbItem grow><input name="q" defaultValue={q} placeholder="Search text, name or city…" aria-label="Search reviews" className="field" /></FbItem>
        <FbItem><Select name="rating" defaultValue={keep.rating} aria-label="Rating" className="field"><option value="">Any rating</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)} ({n})</option>)}</Select></FbItem>
        <FbItem><Select name="product" defaultValue={productId} aria-label="Product" className="field"><option value="">All products</option>{prods.map((p) => <option key={p.id} value={p.id}>{tr(p.name, "en") || p.id}</option>)}</Select></FbItem>
      </FilterBar>
      {rows.length === 0 ? <Empty title={hasFilter ? "No reviews match" : status === "pending" ? "Nothing to moderate" : "No reviews here"} hint={hasFilter ? "Try removing a filter." : "New customer reviews will show up in this list."} action={hasFilter ? <Link href={`/admin/reviews?status=${status}`} className="btn btn-outline btn-sm">Clear filters</Link> : undefined} /> : (
        <ul className="space-y-3">{rows.map(({ r, product }) => (
          <li key={r.id} className="card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex" role="img" aria-label={`${r.rating} of 5 stars`}>{Array.from({ length: 5 }).map((_, i) => <Star key={i} className={`size-4 ${i < r.rating ? "fill-accent text-accent" : "text-line"}`} aria-hidden />)}</span>
              <Badge color={COLORS[r.status]}>{r.status}</Badge>
              <span className="text-xs text-muted">{product ? <Link href={`/admin/products/${r.productId}`} className="font-semibold hover:underline">{tr(product, "en")}</Link> : "—"} · {new Date(r.createdAt).toLocaleDateString("en-GB")}</span>
            </div>
            <p className="mt-2 whitespace-pre-line">{r.body}</p>
            <p className="mt-1 text-sm font-semibold">{r.name}{r.city && <span className="font-normal text-muted"> · {r.city}</span>}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {r.status !== "approved" && <ActionButton action={setReviewStatus} fields={{ id: r.id, status: "approved" }} className="btn btn-primary btn-sm"><Check className="size-4" aria-hidden />Approve</ActionButton>}
              {r.status !== "hidden" && <ActionButton action={setReviewStatus} fields={{ id: r.id, status: "hidden" }}><EyeOff className="size-4" aria-hidden />Hide</ActionButton>}
              <ActionButton action={deleteReview} fields={{ id: r.id }} confirm="Delete this review permanently?" className="btn btn-ghost btn-sm text-danger"><Trash2 className="size-4" aria-hidden />Delete</ActionButton>
            </div>
          </li>
        ))}</ul>
      )}
      <Pager page={page} pages={Math.max(1, Math.ceil((total?.n ?? 0) / PER))} base="/admin/reviews" params={{ status, ...keep }} />
    </div>
  );
}
