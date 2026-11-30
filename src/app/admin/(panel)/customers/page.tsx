import Link from "next/link";
import { and, asc, desc, gt, gte, inArray, like, or, sql, type SQL } from "drizzle-orm";
import { MessageCircle, Phone } from "lucide-react";
import { requirePerm } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { getSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import { formatPhoneIntl, latinDigits, whatsappLink } from "@/lib/phone";
import { Badge, Empty, PageHeader, Pager, FilterBar, FbItem, Stat } from "@/features/admin/components/ui";
import { DataTable, Td } from "@/features/settings/components/table";
import { Tabs } from "@/features/settings/components/tabs";
import { ActionButton } from "@/features/settings/components/action-button";
import { one, pageNum } from "@/features/settings/lib";
import { unblockPhone } from "@/features/crm/actions";
import { BlockForm } from "@/features/crm/components/block-form";
import { Select } from "@/components/ui/select";

export const metadata = { title: "Customers" };
const PER = 25;
const SEGMENTS = [["", "All customers"], ["repeat", "Repeat buyers (2+)"], ["first", "First-time buyers"], ["returns", "Has returns"]] as const;
const SORTS = [["recent", "Last order"], ["spent", "Top spenders"], ["orders", "Most orders"], ["newest", "Newest customers"], ["name", "Name A–Z"]] as const;

export default async function CustomersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePerm("customers.view");
  const sp = await searchParams;
  const tab = one(sp.tab) === "blocked" ? "blocked" : "customers";
  const s = await getSettings();
  const db = getDb();

  if (tab === "blocked") {
    const rows = await db.select().from(schema.blockedPhones).orderBy(desc(schema.blockedPhones.createdAt));
    return (
      <div>
        <PageHeader title="Customers" sub="Blocked numbers cannot place orders." />
        <Tabs base="/admin/customers" current="blocked" items={[{ id: "customers", label: "Customers" }, { id: "blocked", label: "Blocked numbers" }]} />
        <div className="space-y-6">
          <section className="card p-5"><h2 className="display mb-4 text-lg font-extrabold">Block a number</h2><BlockForm /></section>
          {rows.length === 0 ? <Empty title="No blocked numbers" hint="Block fake or abusive numbers here, or from a customer's page." /> : (
            <DataTable head={["Phone", "Reason", "Blocked on", ""]}>
              {rows.map((b) => (
                <tr key={b.phone}>
                  <Td className="num font-semibold" ><span dir="ltr">{formatPhoneIntl(b.phone)}</span></Td>
                  <Td className="text-muted">{b.reason || "—"}</Td>
                  <Td className="num text-muted">{new Date(b.createdAt).toLocaleDateString("en-GB")}</Td>
                  <Td><div className="flex justify-end"><ActionButton action={unblockPhone} fields={{ phone: b.phone }} confirm={`Unblock ${formatPhoneIntl(b.phone)}?`}>Unblock</ActionButton></div></Td>
                </tr>
              ))}
            </DataTable>
          )}
        </div>
      </div>
    );
  }

  const q = one(sp.q).trim().slice(0, 60);
  const seg = SEGMENTS.some((x) => x[0] === one(sp.seg)) ? one(sp.seg) : "";
  const sort = SORTS.some((x) => x[0] === one(sp.sort)) ? one(sp.sort) : "recent";
  const page = pageNum(sp.page);
  const digits = latinDigits(q).replace(/\D/g, "");
  const C = schema.customers;
  const conds: (SQL | undefined)[] = [q ? or(like(C.name, `%${q}%`), digits.length >= 3 ? like(C.phone, `%${digits.replace(/^0+/, "")}%`) : undefined) : undefined];
  if (seg === "repeat") conds.push(gte(C.ordersCount, 2));
  if (seg === "first") conds.push(sql`${C.ordersCount} <= 1`);
  if (seg === "returns") conds.push(gt(C.returnedCount, 0));
  const where = and(...conds);
  const order = sort === "spent" ? [desc(C.totalSpent)] : sort === "orders" ? [desc(C.ordersCount), desc(C.totalSpent)] : sort === "newest" ? [desc(C.createdAt)] : sort === "name" ? [asc(C.name)] : [desc(C.lastOrderAt), desc(C.createdAt)];
  const [rows, total, agg] = await Promise.all([
    db.select().from(C).where(where).orderBy(...order).limit(PER).offset((page - 1) * PER),
    db.select({ n: sql<number>`count(*)` }).from(C).where(where).get(),
    db.select({ n: sql<number>`count(*)`, repeat: sql<number>`coalesce(sum(${C.ordersCount} >= 2), 0)`, spent: sql<number>`coalesce(sum(${C.totalSpent}), 0)`, orders: sql<number>`coalesce(sum(${C.ordersCount}), 0)`, risky: sql<number>`coalesce(sum(${C.returnedCount} > 0), 0)` }).from(C).get(),
  ]);
  const blocked = new Set(rows.length ? (await db.select({ p: schema.blockedPhones.phone }).from(schema.blockedPhones).where(inArray(schema.blockedPhones.phone, rows.map((r) => r.phone)))).map((b) => b.p) : []);
  const cur = s.store.currency;
  const n = agg?.n ?? 0;
  const hasFilter = !!(q || seg || sort !== "recent");
  return (
    <div>
      <PageHeader title="Customers" sub={`${total?.n ?? 0} customer${total?.n === 1 ? "" : "s"}${hasFilter ? " match" : ""}`} />
      <Tabs base="/admin/customers" current="customers" items={[{ id: "customers", label: "Customers" }, { id: "blocked", label: "Blocked numbers" }]} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Customers" value={n} sub={`${agg?.orders ?? 0} orders in total`} />
        <Stat label="Repeat buyers" value={n ? `${Math.round(((agg?.repeat ?? 0) / n) * 100)}%` : "—"} sub={`${agg?.repeat ?? 0} ordered 2+ times`} tone="ok" />
        <Stat label="Revenue" value={formatMoney(agg?.spent ?? 0, cur)} sub={agg?.orders ? `${formatMoney(Math.round((agg.spent ?? 0) / agg.orders), cur)} per order` : undefined} />
        <Stat label="With returns" value={agg?.risky ?? 0} sub="at least one returned order" tone={agg?.risky ? "danger" : undefined} />
      </div>
      <FilterBar actions={<><button className="btn btn-primary">Apply</button>{hasFilter && <Link href="/admin/customers" className="btn btn-outline">Clear</Link>}</>}>
        <FbItem grow><input name="q" defaultValue={q} placeholder="Search by name or phone…" aria-label="Search customers" className="field" /></FbItem>
        <FbItem><Select name="seg" defaultValue={seg} aria-label="Segment" className="field">{SEGMENTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></FbItem>
        <FbItem><Select name="sort" defaultValue={sort} aria-label="Sort by" className="field">{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></FbItem>
      </FilterBar>
      {rows.length === 0 ? <Empty title={hasFilter ? "No customers match" : "No customers yet"} hint={hasFilter ? "Try another name, phone number or segment." : "Customers appear here after their first order."} action={hasFilter ? <Link href="/admin/customers" className="btn btn-outline btn-sm">Clear filters</Link> : undefined} /> : (
        <DataTable minWidth="48rem" caption="Customers" head={["Customer", "Orders", "Delivered", "Returned", "Spent", "Last order", { label: "Contact", end: true }]}>
          {rows.map((c) => (
            <tr key={c.id} className="hover:bg-sunken/40">
              <Td><Link href={`/admin/customers/${c.id}`} className="font-semibold hover:underline">{c.name}</Link> {blocked.has(c.phone) && <Badge color="#dc2626">Blocked</Badge>}{c.ordersCount >= 3 && <> <Badge color="#7c3aed">Loyal</Badge></>}<div className="num text-xs text-muted" dir="ltr">{formatPhoneIntl(c.phone)}</div></Td>
              <Td className="num">{c.ordersCount}</Td><Td className="num text-ok">{c.deliveredCount}</Td><Td className={`num ${c.returnedCount ? "text-danger" : "text-muted"}`}>{c.returnedCount}</Td>
              <Td className="num font-semibold">{formatMoney(c.totalSpent, cur)}</Td>
              <Td className="num whitespace-nowrap text-muted">{c.lastOrderAt ? new Date(c.lastOrderAt).toLocaleDateString("en-GB") : "—"}</Td>
              <Td end><div className="flex justify-end gap-1.5">
                <a href={`tel:+${c.phone}`} className="btn btn-outline btn-sm !px-2" aria-label={`Call ${c.name}`} title="Call"><Phone className="size-4" aria-hidden /></a>
                <a href={whatsappLink(c.phone)} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm !px-2" aria-label={`WhatsApp ${c.name}`} title="WhatsApp"><MessageCircle className="size-4" aria-hidden /></a>
              </div></Td>
            </tr>
          ))}
        </DataTable>
      )}
      <Pager page={page} pages={Math.max(1, Math.ceil((total?.n ?? 0) / PER))} base="/admin/customers" params={{ q, seg, sort: sort === "recent" ? "" : sort }} />
    </div>
  );
}
