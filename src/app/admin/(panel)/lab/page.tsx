import Link from "next/link";
import { requirePerm } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { getSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import { Badge, Empty, FbItem, FilterBar, PageHeader, Stat } from "@/features/admin/components/ui";
import { Tabs } from "@/features/settings/components/tabs";
import { DataTable } from "@/features/settings/components/table";
import { one } from "@/features/settings/lib";
import { listLabItems } from "@/features/lab/server";
import { LAB_STATUSES, PRIORITIES, STATUS_META } from "@/features/lab/constants";
import { decide, totals, unitMath } from "@/features/lab/economics";
import { Board, type BoardCard } from "@/features/lab/components/board";
import { Plan } from "@/features/lab/components/plan";
import { NewItemButton } from "@/features/lab/components/new-item";

export const metadata = { title: "Product Lab" };

const shortDay = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function LabPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePerm("lab.view");
  const sp = await searchParams;
  const view = ["table", "plan"].includes(one(sp.view)) ? one(sp.view) : "board";
  const canEdit = can(user.role, "lab.edit");
  const filters = view === "table" ? { q: one(sp.q).slice(0, 60), status: one(sp.status), priority: Number(one(sp.priority)) || undefined, sort: one(sp.sort) } : {};
  const [items, all, s] = await Promise.all([listLabItems(filters), listLabItems(), getSettings()]);
  const cur = s.store.currency;
  const money = (n: number) => formatMoney(n, cur, "en");
  const spend = all.reduce((n, i) => n + i.totals.spend, 0);
  const profit = all.reduce((n, i) => n + totals([i.totals], i.economics).profit, 0);
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(one(sp.month)) ? one(sp.month) : new Date().toISOString().slice(0, 7);

  const cards: BoardCard[] = items.map((i) => ({
    id: i.id, name: i.name, niche: i.niche, status: i.status, priority: i.priority, cover: i.cover,
    dates: i.startDate && i.endDate ? `${shortDay(i.startDate)} – ${shortDay(i.endDate)}` : i.startDate ? `from ${shortDay(i.startDate)}` : i.endDate ? `by ${shortDay(i.endDate)}` : "",
    spend: i.totals.spend ? money(i.totals.spend) : null, leads: i.totals.leads,
    progress: i.checklist.length ? `${i.checklist.filter((c) => c.done).length}/${i.checklist.length}` : "",
  }));

  return (
    <div>
      <PageHeader title="Product Lab" sub="Plan, test and judge products before you commit stock to them." actions={canEdit && <NewItemButton key={one(sp.new)} startOpen={one(sp.new) === "1"} />} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="In the pipeline" value={all.filter((i) => i.status !== "winner" && i.status !== "dropped").length} sub={`${all.length} in total`} />
        <Stat label="Testing now" value={all.filter((i) => i.status === "testing").length} />
        <Stat label="Winners" value={all.filter((i) => i.status === "winner").length} tone="ok" />
        <Stat label="Test profit" value={money(profit)} sub={`${money(spend)} spent on ads`} tone={profit < 0 ? "danger" : "ok"} />
      </div>
      <Tabs base="/admin/lab" param="view" current={view} items={[{ id: "board", label: "Board" }, { id: "table", label: "Table" }, { id: "plan", label: "Plan" }]} label="Views" />
      {!all.length ? (
        <Empty title="No products in the lab yet" hint="Add a product you want to try. Keep its links, creatives, numbers and results in one place." action={canEdit ? <NewItemButton /> : undefined} />
      ) : view === "plan" ? <Plan items={items} month={month} /> : view === "table" ? (
        <>
          <FilterBar hidden={{ view: "table" }}>
            <FbItem label="Search" grow><input name="q" defaultValue={filters.q} className="field" placeholder="Name, niche or note" aria-label="Search" /></FbItem>
            <FbItem label="Stage"><select name="status" defaultValue={filters.status} className="field" aria-label="Stage"><option value="">All stages</option>{LAB_STATUSES.map((x) => <option key={x} value={x}>{STATUS_META[x].label}</option>)}</select></FbItem>
            <FbItem label="Priority"><select name="priority" defaultValue={String(filters.priority ?? "")} className="field" aria-label="Priority"><option value="">Any</option>{PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</select></FbItem>
            <FbItem label="Sort"><select name="sort" defaultValue={filters.sort} className="field" aria-label="Sort"><option value="">Last change</option><option value="name">Name</option><option value="priority">Priority</option><option value="start">Start date</option></select></FbItem>
          </FilterBar>
          <DataTable minWidth="56rem" head={["Product", "Stage", "Priority", { label: "Breakeven CPL", end: true }, { label: "Spend", end: true }, { label: "Leads", end: true }, { label: "CPL", end: true }, "Advice"]}
            empty={!items.length ? <p className="dt-empty">No product matches these filters.</p> : undefined}>
            {items.map((i) => {
              const t = totals([i.totals], i.economics);
              const hint = decide(i.totals.leads || i.totals.spend ? [i.totals] : [], i.economics);
              return (
                <tr key={i.id}>
                  <td><Link href={`/admin/lab/${i.id}`} className="font-bold hover:underline">{i.name}</Link><span className="block text-xs text-muted">{i.niche}</span></td>
                  <td><Badge color={STATUS_META[i.status].color}>{STATUS_META[i.status].label}</Badge></td>
                  <td>{PRIORITIES.find((p) => p.value === i.priority)?.label}</td>
                  <td className="is-end num">{i.economics.sellPrice && i.economics.productCost ? money(unitMath(i.economics).breakevenCpl) : "—"}</td>
                  <td className="is-end num">{money(t.spend)}</td>
                  <td className="is-end num">{t.leads}</td>
                  <td className="is-end num">{t.cpl === null ? "—" : money(t.cpl)}</td>
                  <td className="text-sm font-semibold">{hint.title}</td>
                </tr>
              );
            })}
          </DataTable>
        </>
      ) : <Board cards={cards} canEdit={canEdit} />}
    </div>
  );
}
