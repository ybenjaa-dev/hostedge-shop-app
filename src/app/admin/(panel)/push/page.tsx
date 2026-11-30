import { requirePerm } from "@/lib/auth";
import { getEnv } from "@/lib/env";
import { ensureSchema } from "@/db/ensure-schema";
import { getSettings } from "@/lib/settings";
import { fileUrl } from "@/lib/storage";
import { Empty, FbItem, FilterBar, PageHeader, Pager, Panel, Stat } from "@/features/admin/components/ui";
import { one, pageNum } from "@/features/settings/lib";
import { SendModal } from "@/features/push/components/send-modal";
import { HistoryTable, type SortKey } from "@/features/push/components/history-table";
import { getVapid } from "@/features/push/server";
import { audienceChips, fmtDate, parseAudience, parseErrors, pct, type PushRow } from "@/features/push/format";
import { ensureLangs } from "@/lib/languages";
import { labelOf } from "@/lib/i18n-core";
import { Select } from "@/components/ui/select";

export const metadata = { title: "Push notifications" };

const PER = 12;
const SORTS: Record<SortKey, string> = { date: "created_at", delivered: "delivered", failed: "failed", clicks: "clicks" };
type Raw = { id: string; title: string; body: string; url: string | null; image: string | null; audience: string; status: "sending" | "sent"; targeted: number; delivered: number; failed: number; expired: number; clicks: number; errors: string; by: string | null; at: number; done: number | null };

export default async function PushPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePerm("push.send");
  await ensureSchema();
  await getVapid();
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 80);
  const status = one(sp.status) === "sending" || one(sp.status) === "sent" ? one(sp.status) : "";
  const sort: SortKey = (Object.keys(SORTS) as SortKey[]).includes(one(sp.sort) as SortKey) ? (one(sp.sort) as SortKey) : "date";
  const dir: "asc" | "desc" = one(sp.dir) === "asc" ? "asc" : "desc";
  const page = pageNum(sp.page);

  const w: string[] = []; const args: unknown[] = [];
  if (q) { w.push("(title LIKE ? ESCAPE '\\' OR body LIKE ? ESCAPE '\\')"); const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`; args.push(like, like); }
  if (status) { w.push("status = ?"); args.push(status); }
  const where = w.length ? `WHERE ${w.join(" AND ")}` : "";

  const db = getEnv().DB;
  const s = await getSettings();
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const [subs, countries, cities, list, filtered, totals, month, last] = await db.batch([
    db.prepare("SELECT COUNT(*) AS n, SUM(CASE WHEN last_sent_at IS NOT NULL THEN 1 ELSE 0 END) AS reached FROM push_subscriptions WHERE active = 1"),
    db.prepare("SELECT DISTINCT country AS v FROM push_subscriptions WHERE active = 1 AND country IS NOT NULL ORDER BY 1 LIMIT 60"),
    db.prepare("SELECT city AS v, COUNT(*) AS n FROM push_subscriptions WHERE active = 1 AND city IS NOT NULL GROUP BY city ORDER BY n DESC LIMIT 80"),
    db.prepare(`SELECT id, title, body, url, image, audience, status, targeted, delivered, failed, expired, clicks, errors, created_by AS by, created_at AS at, completed_at AS done FROM push_messages ${where} ORDER BY ${SORTS[sort]} ${dir.toUpperCase()}, created_at DESC LIMIT ? OFFSET ?`).bind(...args, PER, (page - 1) * PER),
    db.prepare(`SELECT COUNT(*) AS n FROM push_messages ${where}`).bind(...args),
    db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(delivered),0) AS delivered, COALESCE(SUM(failed),0) AS failed, COALESCE(SUM(clicks),0) AS clicks FROM push_messages"),
    db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(delivered),0) AS delivered FROM push_messages WHERE created_at >= ?").bind(monthStart.getTime()),
    db.prepare("SELECT created_at AS at FROM push_messages ORDER BY created_at DESC LIMIT 1"),
  ]);
  const sub = subs!.results[0] as { n: number; reached: number | null };
  const t = totals!.results[0] as { n: number; delivered: number; failed: number; clicks: number };
  const mo = month!.results[0] as { n: number; delivered: number };
  const lastAt = (last!.results[0] as { at: number } | undefined)?.at;
  const total = (filtered!.results[0] as { n: number }).n;
  await ensureLangs();

  const rows: PushRow[] = (list!.results as Raw[]).map((r) => ({
    id: r.id, title: r.title, body: r.body, url: r.url ?? "", image: r.image ?? "", status: r.status,
    targeted: r.targeted, delivered: r.delivered, failed: r.failed, expired: r.expired, clicks: r.clicks,
    errors: parseErrors(r.errors), audience: audienceChips(parseAudience(r.audience), labelOf), by: r.by ?? "", at: r.at, completedAt: r.done,
  }));

  const iconKey = s.branding.favicon || s.branding.logo;
  const brand = { name: s.store.name, icon: iconKey ? fileUrl(iconKey, "thumb") : "" };
  const params = { q, status, sort: sort === "date" ? "" : sort, dir: dir === "desc" ? "" : dir };
  const filtering = !!(q || status);
  const attempts = t.delivered + t.failed;

  return (
    <div>
      <PageHeader title="Push notifications" sub="Send messages to people who allowed notifications on your store."
        actions={<SendModal total={sub.n} countries={(countries!.results as { v: string }[]).map((r) => r.v)} cities={(cities!.results as { v: string }[]).map((r) => r.v)} brand={brand} />} />
      {!s.engage.push && <p className="mb-4 rounded-xl bg-warn/10 p-3 text-sm font-medium">Push is switched off — turn it on in Settings → App &amp; push so visitors can subscribe.</p>}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Subscribers" value={sub.n} sub={sub.n ? `${sub.reached ?? 0} reached at least once` : "No one has subscribed yet"} />
        <Stat label="Sent this month" value={mo.n} sub={`${mo.delivered} notification${mo.delivered === 1 ? "" : "s"} delivered`} />
        <Stat label="Delivery rate" value={attempts ? `${pct(t.delivered, attempts)}%` : "—"} sub={attempts ? `${t.failed} failed in total` : "After your first send"} tone={attempts ? (pct(t.delivered, attempts) >= 90 ? "ok" : "danger") : undefined} />
        <Stat label="Open rate" value={t.delivered ? `${pct(t.clicks, t.delivered)}%` : "—"} sub={lastAt ? `Last sent ${fmtDate(lastAt)}` : "Nothing sent yet"} />
      </div>

      <Panel title="History" actions={<span className="text-sm text-muted">{total} message{total === 1 ? "" : "s"}</span>}>
        <FilterBar hidden={{ sort: params.sort, dir: params.dir }} actions={filtering ? <a href="/admin/push" className="btn btn-ghost btn-sm">Clear</a> : undefined}>
          <FbItem label="Search" grow wide><input type="search" name="q" defaultValue={q} placeholder="Title or message…" maxLength={80} className="field" aria-label="Search notifications" /></FbItem>
          <FbItem label="Status"><Select name="status" defaultValue={status} className="field" aria-label="Filter by status"><option value="">All</option><option value="sent" data-color="#16a34a">Sent</option><option value="sending" data-color="#d97706">Sending</option></Select></FbItem>
        </FilterBar>
        <div className="mt-4">
          {rows.length === 0 ? (
            filtering
              ? <Empty title="No notifications match" hint="Try a different search or clear the filters." action={<a href="/admin/push" className="btn btn-outline btn-sm">Clear filters</a>} />
              : <Empty title="Nothing sent yet" hint={sub.n ? "Use “New notification” to send your first message." : "Visitors who accept notifications on your store become subscribers. Then you can message them here."} />
          ) : (
            <>
              <HistoryTable rows={rows} brand={brand} sort={sort} dir={dir} q={q} status={status} />
              <Pager page={page} pages={Math.ceil(total / PER)} base="/admin/push" params={params} />
            </>
          )}
        </div>
      </Panel>
    </div>
  );
}
