import Link from "next/link";
import { requirePerm } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { getSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import { Empty, FbItem, FilterBar, PageHeader, Stat } from "@/features/admin/components/ui";
import { Tabs } from "@/features/settings/components/tabs";
import { one } from "@/features/settings/lib";
import { getLabItem, labNiches, listLabItems, searchLabNotes, type LabFull } from "@/features/lab/server";
import { LAB_STATUSES, NOTE_META, NOTE_TYPES, PRIORITIES, STATUS_META } from "@/features/lab/constants";
import { decide, totals, unitMath } from "@/features/lab/economics";
import { ItemList, type ItemCard } from "@/features/lab/components/item-list";
import { Plan } from "@/features/lab/components/plan";
import { Compare } from "@/features/lab/components/compare";
import { Notes } from "@/features/lab/components/notes";
import { QuickAdd } from "@/features/lab/components/quick-add";
import { NewItemButton } from "@/features/lab/components/new-item";
import { Select } from "@/components/ui/select";

export const metadata = { title: "Product Lab" };

const shortDay = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const VIEWS = ["board", "table", "plan", "notes", "compare"] as const;

export default async function LabPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePerm("lab.view");
  const sp = await searchParams;
  const view = VIEWS.find((v) => v === one(sp.view)) ?? "board";
  const canEdit = can(user.role, "lab.edit");
  // every filter lives in the address, so a view can be bookmarked or shared
  const f = {
    q: one(sp.q).slice(0, 80), status: one(sp.status), niche: one(sp.niche).slice(0, 80), priority: Number(one(sp.priority)) || undefined,
    minScore: Number(one(sp.score)) || undefined, hasAds: one(sp.ads) === "1", archived: one(sp.archived) === "1", sort: one(sp.sort),
  };
  const type = one(sp.type);
  const [items, all, niches, s] = await Promise.all([listLabItems(f), listLabItems(), labNiches(), getSettings()]);
  const cur = s.store.currency;
  const money = (n: number) => formatMoney(n, cur, "en");
  const spend = all.reduce((n, i) => n + i.totals.spend, 0);
  const profit = all.reduce((n, i) => n + totals([i.totals], i.economics).profit, 0);
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(one(sp.month)) ? one(sp.month) : new Date().toISOString().slice(0, 7);
  const filtered = !!(f.q || f.status || f.niche || f.priority || f.minScore || f.hasAds || f.archived || f.sort);
  const keep = { q: f.q, status: f.status, niche: f.niche, priority: one(sp.priority), score: one(sp.score), ads: one(sp.ads), archived: one(sp.archived), sort: f.sort };
  const href = (v: string) => { const u = new URLSearchParams({ view: v }); if (v !== "compare") for (const [k, x] of Object.entries(keep)) if (x) u.set(k, x); return `/admin/lab?${u}`; };

  const cards: ItemCard[] = items.map((i) => {
    const e = i.economics, math = unitMath(e), t = totals([i.totals], e), priced = !!(e.sellPrice && e.productCost);
    const tested = !!(i.totals.leads || i.totals.spend);
    return {
      id: i.id, name: i.name, niche: i.niche, status: i.status, priority: i.priority, cover: i.cover, adImage: i.adImage,
      dates: i.startDate && i.endDate ? `${shortDay(i.startDate)} – ${shortDay(i.endDate)}` : i.startDate ? `from ${shortDay(i.startDate)}` : i.endDate ? `by ${shortDay(i.endDate)}` : "",
      spend: i.totals.spend ? money(i.totals.spend) : null, leads: i.totals.leads, cpl: t.cpl === null ? "—" : money(t.cpl),
      margin: priced ? money(math.margin) : "—", breakeven: priced ? money(math.breakevenCpl) : "—",
      progress: i.checklist.length ? `${i.checklist.filter((c) => c.done).length}/${i.checklist.length}` : "",
      links: i.links, ads: i.ads, notes: i.noteCount, score: i.score, strength: i.strength, advice: decide(tested ? [i.totals] : [], e).title,
    };
  });
  const ids = view === "compare" ? [...new Set([sp.ids ?? []].flat().join(",").split(",").filter(Boolean))].slice(0, 5) : [];
  const compared = (await Promise.all(ids.map((i) => getLabItem(i)))).filter((x): x is LabFull => !!x);
  const found = view === "notes" ? await searchLabNotes({ q: f.q, type }) : [];

  return (
    <div>
      <PageHeader title="Product Lab" sub="Plan, test and judge products before you commit stock to them." actions={canEdit && <NewItemButton key={one(sp.new)} startOpen={one(sp.new) === "1"} />} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="In the pipeline" value={all.filter((i) => i.status !== "winner" && i.status !== "dropped").length} sub={`${all.length} in total`} />
        <Stat label="Testing now" value={all.filter((i) => i.status === "testing").length} />
        <Stat label="Winners" value={all.filter((i) => i.status === "winner").length} tone="ok" />
        <Stat label="Test profit" value={money(profit)} sub={`${money(spend)} spent on ads`} tone={profit < 0 ? "danger" : "ok"} />
      </div>
      {canEdit && <div className="mb-4"><QuickAdd items={all.map((i) => ({ id: i.id, name: i.name }))} /></div>}
      <Tabs base="/admin/lab" param="view" current={view} items={VIEWS.map((v) => ({ id: v, label: v[0]!.toUpperCase() + v.slice(1), href: href(v) }))} label="Views" />
      {(view === "board" || view === "table" || view === "plan") && (
        <FilterBar hidden={{ view, month: view === "plan" ? month : undefined }} actions={<><button className="btn btn-primary">Filter</button>{filtered && <Link className="btn btn-ghost" href={`/admin/lab?view=${view}`}>Clear</Link>}</>}>
          <FbItem label="Search" grow><input name="q" defaultValue={f.q} className="field" placeholder="Name, note, ad or link" aria-label="Search" /></FbItem>
          <FbItem label="Stage"><Select name="status" defaultValue={f.status} className="field" aria-label="Stage"><option value="">All stages</option>{LAB_STATUSES.map((x) => <option key={x} value={x} data-color={STATUS_META[x].color}>{STATUS_META[x].label}</option>)}</Select></FbItem>
          <FbItem label="Niche"><Select name="niche" defaultValue={f.niche} className="field" aria-label="Niche"><option value="">All niches</option>{niches.map((n) => <option key={n} value={n}>{n}</option>)}</Select></FbItem>
          <FbItem label="Priority"><Select name="priority" defaultValue={String(f.priority ?? "")} className="field" aria-label="Priority"><option value="">Any</option>{PRIORITIES.map((p) => <option key={p.value} value={p.value} data-color={p.color}>{p.label}</option>)}</Select></FbItem>
          <FbItem label="Score"><Select name="score" defaultValue={one(sp.score)} className="field" aria-label="Minimum score"><option value="">Any</option>{[2, 3, 4].map((n) => <option key={n} value={n}>{n}+ of 5</option>)}</Select></FbItem>
          <FbItem label="Ads"><Select name="ads" defaultValue={one(sp.ads)} className="field" aria-label="Ads"><option value="">Any</option><option value="1">Has ads</option></Select></FbItem>
          <FbItem label="Show"><Select name="archived" defaultValue={one(sp.archived)} className="field" aria-label="Show"><option value="">Active</option><option value="1">Archived</option></Select></FbItem>
          <FbItem label="Sort"><Select name="sort" defaultValue={f.sort} className="field" aria-label="Sort"><option value="">Last change</option><option value="score">Best score</option><option value="name">Name</option><option value="priority">Priority</option><option value="start">Start date</option></Select></FbItem>
        </FilterBar>
      )}
      {view === "compare" ? <Compare items={compared} choices={all.map((i) => ({ id: i.id, name: i.name }))} currency={cur} />
        : view === "notes" ? (
          <>
            <FilterBar hidden={{ view: "notes" }}>
              <FbItem label="Search all notes" grow><input name="q" defaultValue={f.q} className="field" placeholder="Words, tag or product" aria-label="Search all notes" /></FbItem>
              <FbItem label="Type"><Select name="type" defaultValue={type} className="field" aria-label="Type"><option value="">All types</option>{NOTE_TYPES.map((t) => <option key={t} value={t} data-color={NOTE_META[t].color}>{NOTE_META[t].label}</option>)}</Select></FbItem>
            </FilterBar>
            <Notes notes={found} canEdit={canEdit} />
          </>
        )
        : !all.length && !filtered ? <Empty title="No products in the lab yet" hint="Add a product you want to try, or paste a link in Quick add. Keep its ads, links, notes, numbers and results in one place." action={canEdit ? <NewItemButton /> : undefined} />
        : view === "plan" ? <Plan items={items} month={month} />
        : <ItemList cards={cards} view={view} canEdit={canEdit} archived={f.archived} />}
    </div>
  );
}
