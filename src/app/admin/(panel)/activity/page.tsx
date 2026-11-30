import { DateRangeField } from "@/features/admin/components/date-picker";
import Link from "next/link";
import { and, desc, gte, lte, eq, sql } from "drizzle-orm";
import { requirePerm } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { Empty, PageHeader, Pager, FilterBar, FbItem } from "@/features/admin/components/ui";
import { one, pageNum } from "@/features/settings/lib";
import { ActivityTable, type ActivityRow } from "./_components/activity-table";
import { Select } from "@/components/ui/select";

export const metadata = { title: "Activity log" };
const PER = 50;
const dateMs = (v: string, end: boolean) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? Date.parse(`${v}T${end ? "23:59:59.999" : "00:00:00.000"}Z`) : NaN);

export default async function ActivityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePerm("activity.view");
  const sp = await searchParams;
  const user = one(sp.user).slice(0, 40), q = one(sp.q).trim().slice(0, 60), action = one(sp.action).trim().slice(0, 40), from = one(sp.from), to = one(sp.to);
  const page = pageNum(sp.page);
  const f = dateMs(from, false), t = dateMs(to, true);
  const esc = action.replace(/[\\%_]/g, (c) => `\\${c}`);
  const escQ = q.replace(/[\\%_]/g, (c) => `\\${c}`);
  const where = and(
    q ? sql`(${schema.activityLog.action} LIKE ${"%" + escQ + "%"} ESCAPE '\\' OR ${schema.activityLog.entityId} LIKE ${"%" + escQ + "%"} ESCAPE '\\' OR ${schema.activityLog.meta} LIKE ${"%" + escQ + "%"} ESCAPE '\\' OR ${schema.activityLog.userName} LIKE ${"%" + escQ + "%"} ESCAPE '\\')` : undefined,
    user ? eq(schema.activityLog.userName, user) : undefined,
    action ? sql`${schema.activityLog.action} LIKE ${esc + "%"} ESCAPE '\\'` : undefined,
    Number.isNaN(f) ? undefined : gte(schema.activityLog.createdAt, f),
    Number.isNaN(t) ? undefined : lte(schema.activityLog.createdAt, t),
  );
  const db = getDb();
  const [rows, total, users, actions, today] = await Promise.all([
    db.select().from(schema.activityLog).where(where).orderBy(desc(schema.activityLog.createdAt)).limit(PER).offset((page - 1) * PER),
    db.select({ n: sql<number>`count(*)` }).from(schema.activityLog).where(where).get(),
    db.selectDistinct({ n: schema.activityLog.userName }).from(schema.activityLog),
    db.selectDistinct({ a: schema.activityLog.action }).from(schema.activityLog).limit(300),
    db.select({ n: sql<number>`count(*)` }).from(schema.activityLog).where(gte(schema.activityLog.createdAt, Math.floor(Date.now() / 86_400_000) * 86_400_000)).get(),
  ]);
  const areas = [...new Set(actions.map((x) => x.a.split(".")[0]!).filter(Boolean))].sort();
  const filtered = !!(user || action || from || to || q);
  const chip = (label: string, a: string) => {
    const u = new URLSearchParams(); for (const [k, v] of Object.entries({ user, q, from, to, action: a })) if (v) u.set(k, v);
    const on = (action === a) || (!a && !action);
    return <Link key={label} href={`/admin/activity${u.size ? `?${u}` : ""}`} aria-current={on ? "true" : undefined} className={`whitespace-nowrap rounded-full border px-3 py-1 text-sm font-semibold ${on ? "border-brand bg-brand text-brand-ink" : "border-line bg-surface hover:bg-sunken"}`}>{label}</Link>;
  };
  const list: ActivityRow[] = rows.map((r) => ({
    id: r.id, at: r.createdAt, user: r.userName ?? "", action: r.action, entity: r.entity ?? "", entityId: r.entityId ?? "", meta: r.meta ?? "",
    href: r.entityId && r.entity === "order" ? `/admin/orders/${r.entityId}` : r.entityId && r.entity === "product" ? `/admin/products/${r.entityId}` : null,
  }));
  return (
    <div>
      <PageHeader title="Activity log" sub={`Who changed what, and when. ${total?.n ?? 0} ${filtered ? "matching" : "recorded"} · ${today?.n ?? 0} today (UTC)`} />
      {areas.length > 1 && <nav aria-label="Filter by area" className="mb-3 flex flex-wrap gap-2">{chip("All", "")}{areas.map((a) => chip(a, a + "."))}</nav>}
      <FilterBar actions={<><button className="btn btn-primary">Filter</button>{filtered && <Link href="/admin/activity" className="btn btn-outline">Clear</Link>}</>}>
        <FbItem label="Search" grow><input id="f-q" name="q" type="search" defaultValue={q} placeholder="Action, id, user or details…" className="field" /></FbItem>
        <FbItem label="User"><Select id="f-user" name="user" defaultValue={user} className="field"><option value="">Everyone</option>{users.map((u) => u.n && <option key={u.n} value={u.n}>{u.n}</option>)}</Select></FbItem>
        <FbItem label="Action starts with"><input id="f-action" name="action" defaultValue={action} placeholder="order. / settings." className="field" dir="ltr" /></FbItem>
        <FbItem wide><DateRangeField from={from} to={to} label="Date range" /></FbItem>
      </FilterBar>
      {rows.length === 0 ? <Empty title="No activity found" hint={filtered ? "Try widening the filters." : "Changes made in the admin will be listed here."} /> : (
        <ActivityTable rows={list} />
      )}
      <Pager page={page} pages={Math.max(1, Math.ceil((total?.n ?? 0) / PER))} base="/admin/activity" params={{ user, action, from, to, q }} />
    </div>
  );
}
