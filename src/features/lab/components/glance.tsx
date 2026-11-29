import Link from "next/link";
import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { Badge, Panel, Stat } from "@/features/admin/components/ui";
import { fileUrl } from "@/lib/storage";
import { formatMoney } from "@/lib/money";
import { decide, totals, unitMath } from "../economics";
import { CRITERIA, overallScore } from "../score";
import { LANGUAGE_LABEL, LINK_LABEL } from "../constants";
import { domainOf } from "../classify";
import type { LabFull } from "../server";
import { AdCard } from "./ads";
import { CopyText, Favicon, RemoteImage, ScoreBadge } from "./bits";
import { Checklist } from "./checklist";
import { QuickFacts, Summary } from "./inline";
import { Notes } from "./notes";
import { QuickAdd } from "./quick-add";

const More = ({ id, tab, label }: { id: string; tab: string; label: string }) => <Link href={`/admin/lab/${id}?tab=${tab}`} className="text-sm font-bold text-brand hover:underline">{label}</Link>;

/** Everything about a product on one screen. */
export function Glance({ item, currency, canEdit }: { item: LabFull; currency: string; canEdit: boolean }) {
  const money = (n: number | null) => (n === null ? "—" : formatMoney(n, currency, "en"));
  const e = item.economics, math = unitMath(e), t = totals(item.results, e), advice = decide(item.results, e), score = overallScore(item.scorecard);
  const priced = !!(e.sellPrice && e.productCost);
  const quick = { id: item.id, name: item.name, niche: item.niche, status: item.status, priority: item.priority, startDate: item.startDate ?? "", endDate: item.endDate ?? "", notes: item.notes };
  const domains = new Map<string, LabFull["linkList"]>();
  for (const l of item.linkList) { const d = domainOf(l.url); domains.set(d, [...(domains.get(d) ?? []), l]); }
  const card = (title: string, more: ReactNode, body: ReactNode, cls = "") => <Panel title={title} actions={more} className={`min-w-0 ${cls}`}>{body}</Panel>;
  return (
    <div className="space-y-4">
      {canEdit && <QuickAdd itemId={item.id} />}
      <QuickFacts item={quick} canEdit={canEdit} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Score" value={score.score === null ? "—" : `${score.score.toFixed(1)}/5`} sub={`${score.scored} of ${CRITERIA.length} scored`} />
        <Stat label="Margin per delivery" value={priced ? money(math.margin) : "—"} sub={priced ? `${math.marginPct}% of ${money(e.sellPrice)}` : "Add cost and price"} tone={priced ? (math.margin > 0 ? "ok" : "danger") : undefined} />
        <Stat label="Breakeven per lead" value={priced ? money(math.breakevenCpl) : "—"} sub={priced ? `Per delivery ${money(math.breakevenCpa)}` : undefined} />
        <Stat label="Test spend" value={money(t.spend)} sub={`${t.leads} leads · CPL ${money(t.cpl)}`} />
        <Stat label="Advice" value={<span className="text-lg">{item.results.length ? advice.title : "Not tested"}</span>} sub={item.results.length ? `Profit ${money(t.profit)}` : advice.title} tone={advice.verdict === "kill" ? "danger" : advice.verdict === "scale" ? "ok" : undefined} />
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-3">
        <div className="min-w-0 space-y-4 xl:col-span-2">
          {card("Summary", null, <>
            <Summary item={quick} canEdit={canEdit} />
            {item.assets.length > 0 && <ul className="mt-4 flex gap-2 overflow-x-auto">{item.assets.slice(0, 10).map((a) => (
              <li key={a.id} className="size-24 shrink-0 overflow-hidden rounded-lg border border-line bg-sunken">
                {a.kind === "image" ? <a href={fileUrl(a.ref)} target="_blank" rel="noopener noreferrer">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={fileUrl(a.ref, "thumb")} alt={a.name} className="size-24 object-cover" /></a>
                  : <a href={a.kind === "video" ? fileUrl(a.ref) : a.ref} target="_blank" rel="noopener noreferrer nofollow" className="grid size-full place-items-center p-2 text-center text-xs font-bold text-brand">▶ {a.name || "Video"}</a>}
              </li>
            ))}</ul>}
          </>)}
          {card(`Best ads (${item.adList.length})`, <More id={item.id} tab="ads" label="All ads" />, item.adList.length
            ? <ul className="grid gap-3 md:grid-cols-2">{item.adList.slice(0, 4).map((a) => <AdCard key={a.id} ad={a} canEdit={false} compact />)}</ul>
            : <p className="text-sm text-muted">None yet. Paste an Ad Library address or ad text in Quick add.</p>)}
          {card(`Links (${item.linkList.length})`, <More id={item.id} tab="links" label="Manage" />, domains.size
            ? <ul className="grid gap-3 md:grid-cols-2">{[...domains].map(([domain, list]) => (
                <li key={domain} className="min-w-0 rounded-xl border border-line p-3">
                  <p className="mb-1 flex items-center gap-2 text-sm font-extrabold"><Favicon url={list[0]!.url} /><span className="truncate" dir="ltr">{domain}</span><span className="num ms-auto text-xs text-muted">{list.length}</span></p>
                  <ul>{list.map((l) => <li key={l.id}><a href={l.url} target="_blank" rel="noopener noreferrer nofollow" className="flex min-h-10 items-center gap-2 text-sm hover:underline"><Badge>{LINK_LABEL[l.type as keyof typeof LINK_LABEL] ?? l.type}</Badge><span dir="auto" className="min-w-0 flex-1 truncate">{l.label || l.url}</span><ExternalLink className="size-3.5 shrink-0 text-muted" aria-hidden /></a></li>)}</ul>
                </li>
              ))}</ul>
            : <p className="text-sm text-muted">No links yet.</p>)}
          {card(`Ad copy (${item.creativeList.length})`, <More id={item.id} tab="creatives" label="Manage" />, item.creativeList.length
            ? <ul className="grid gap-3 md:grid-cols-2">{item.creativeList.slice(0, 4).map((c) => (
                <li key={c.id} className="min-w-0 rounded-xl border border-line p-3">
                  <p className="flex items-center gap-2"><Badge color="#2563eb">{LANGUAGE_LABEL[c.language as keyof typeof LANGUAGE_LABEL] ?? c.language}</Badge><Badge>{c.status}</Badge><span className="ms-auto"><CopyText value={[c.hook, c.primaryText, c.headline, c.cta].filter(Boolean).join("\n\n")} label="Copy all" /></span></p>
                  <p dir="auto" className="mt-1 line-clamp-3 text-sm"><b>{c.hook}</b> {c.primaryText}</p>
                </li>
              ))}</ul>
            : <p className="text-sm text-muted">No ad copy yet.</p>)}
        </div>
        <div className="min-w-0 space-y-4">
          {card("Scorecard", <More id={item.id} tab="score" label={score.scored ? "Edit" : "Score it"} />, <>
            <p className="mb-2"><ScoreBadge score={score.score} /></p>
            <ul className="space-y-1.5">{CRITERIA.map((c) => { const v = item.scorecard[c.id]; return (
              <li key={c.id} className="text-sm">
                <div className="flex items-center gap-2"><span className="w-32 shrink-0">{c.label}</span><span className="h-2 flex-1 overflow-hidden rounded-full bg-sunken"><span className="block h-full rounded-full bg-brand" style={{ width: `${(v?.score ?? 0) * 20}%` }} /></span><b className="num w-6 text-end">{v?.score ?? "—"}</b></div>
                {v?.reason && <p dir="auto" className="text-xs text-muted">{v.reason}</p>}
              </li>
            ); })}</ul>
          </>)}
          {card("Latest results", <More id={item.id} tab="results" label="Log results" />, item.results.length
            ? <ul className="divide-y divide-line">{item.results.slice(0, 5).map((r) => <li key={r.id} className="num flex flex-wrap justify-between gap-x-2 py-1.5 text-sm"><span>{r.date}</span><span>{money(r.spend)} · {r.leads} leads · {r.delivered} delivered</span></li>)}</ul>
            : <p className="text-sm text-muted">No test results yet.</p>)}
          <Checklist key={JSON.stringify(item.checklist)} itemId={item.id} initial={item.checklist} canEdit={canEdit} />
          {card(`Notes (${item.noteList.length})`, <More id={item.id} tab="notes" label="All notes" />, <Notes itemId={item.id} notes={item.noteList.slice(0, 4)} canEdit={canEdit} compact />)}
          {item.adList[0] && <RemoteImage src={item.adList[0].landingImage} alt="Product page picture" className="w-full rounded-2xl border border-line" />}
        </div>
      </div>
    </div>
  );
}
