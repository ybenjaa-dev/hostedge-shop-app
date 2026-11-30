import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { allLangs, langMeta, LANGS } from "@/lib/i18n-core";
import { getLangConfig, pristineKeys, pristineText } from "@/lib/languages";
import { PageHeader, Panel, Pager, FilterBar, FbItem, Empty } from "@/features/admin/components/ui";
import { ActionButton } from "@/features/settings/components/action-button";
import { one, pageNum } from "@/features/settings/lib";
import { TranslateForm } from "@/features/languages/components/translate-form";
import { ImportForm } from "@/features/languages/components/import-form";
import { resetTranslations } from "@/features/languages/actions";
import { Select } from "@/components/ui/select";

export const metadata = { title: "Translate" };
const PER = 30;

export default async function TranslatePage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireOwner();
  const { code } = await params;
  const cfg = await getLangConfig();
  const meta = allLangs().includes(code) ? langMeta(code) : undefined;
  if (!meta) notFound();
  const sp = await searchParams;
  const q = one(sp.q).trim().toLowerCase().slice(0, 60), only = one(sp.only), page = pageNum(sp.page);
  const builtin = (LANGS as readonly string[]).includes(code);
  const base = builtin ? code : cfg.fallback[code] ?? "en";
  const mine = cfg.strings[code] ?? {};
  const keys = pristineKeys();
  const sourceOf = (k: string) => pristineText("en", k) || pristineText(base, k);
  const filtered = keys.filter((k) => {
    if (only === "missing" && k in mine) return false;
    if (only === "done" && !(k in mine)) return false;
    if (q && !(k.toLowerCase().includes(q) || sourceOf(k).toLowerCase().includes(q) || (mine[k] ?? "").toLowerCase().includes(q))) return false;
    return true;
  });
  const slice = filtered.slice((page - 1) * PER, page * PER);
  const done = Object.keys(mine).length;
  const pct = keys.length ? Math.min(100, Math.round((done / keys.length) * 100)) : 0;
  const chip = (v: string, label: string, n: number) => {
    const u = new URLSearchParams(); if (q) u.set("q", q); if (v) u.set("only", v);
    const on = only === v;
    return <Link key={v || "all"} href={`/admin/languages/${code}${u.size ? `?${u}` : ""}`} aria-current={on ? "true" : undefined} className={`rounded-full border px-3 py-1.5 text-sm font-bold ${on ? "border-brand bg-brand-soft text-brand" : "border-line hover:border-ink/40"}`}>{label} <span className="num font-semibold opacity-70">{n}</span></Link>;
  };
  return (
    <div>
      <PageHeader title={`${builtin ? "Edit wording" : "Translate"} · ${meta.native}`} sub={builtin ? "Change any text of the built-in interface for this language. Leave a field empty to keep the original." : `${done} of ${keys.length} texts translated. Empty fields show the ${base.toUpperCase()} text.`}
        actions={<Link href="/admin/languages" className="btn btn-outline btn-sm">← Languages</Link>} />
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
        <div className="card p-4">
          <div className="flex items-baseline justify-between gap-3"><span className="text-sm font-bold">{builtin ? "Customised wording" : "Translation progress"}</span><span className="num text-sm font-extrabold">{builtin ? `${done} of ${keys.length}` : `${pct}%`}</span></div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-label="Progress" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className={`h-full rounded-full ${pct >= 100 && !builtin ? "bg-ok" : "bg-brand"}`} style={{ width: `${pct}%` }} /></div>
          {!builtin && <p className="mt-1.5 text-xs text-muted">{keys.length - done} text{keys.length - done === 1 ? "" : "s"} still use the {base.toUpperCase()} wording.</p>}
        </div>
        <nav aria-label="Filter texts" className="flex flex-wrap gap-2">{chip("", "All", keys.length)}{chip("missing", builtin ? "Original" : "Missing", keys.length - done)}{chip("done", builtin ? "Customised" : "Translated", done)}</nav>
      </div>
      <FilterBar actions={<><button className="btn btn-primary">Filter</button>{(q || only) && <Link href={`/admin/languages/${code}`} className="btn btn-outline">Clear</Link>}</>}>
        <FbItem grow><input name="q" defaultValue={q} placeholder="Search a text or key…" aria-label="Search texts" className="field" /></FbItem>
        <FbItem><Select name="only" defaultValue={only} className="field" aria-label="Show"><option value="">All texts</option><option value="missing">Not translated yet</option><option value="done">{builtin ? "Customised" : "Translated"}</option></Select></FbItem>
      </FilterBar>
      {slice.length === 0 ? <Empty title="No texts match" /> : <TranslateForm code={code} dir={meta.dir} rows={slice.map((k) => ({ key: k, source: sourceOf(k), value: mine[k] ?? pristineText(base, k), edited: k in mine }))} />}
      <Pager page={page} pages={Math.max(1, Math.ceil(filtered.length / PER))} base={`/admin/languages/${code}`} params={{ q, only }} />
      <Panel title="Work in a spreadsheet" className="mt-6">
        <p className="mb-3 text-sm text-muted">Download every text, give the file to a translator, then import it back. Keep the columns: key, English text, translation.</p>
        <div className="flex flex-wrap items-end gap-3">
          <a className="btn btn-outline btn-sm" href={`/admin/languages/${code}/export`}>Download CSV</a>
          <ImportForm code={code} />
          {done > 0 && <ActionButton action={resetTranslations} fields={{ code }} confirm="Delete every translation for this language?" className="btn btn-outline btn-sm !text-danger">{builtin ? "Restore original wording" : "Clear translations"}</ActionButton>}
        </div>
      </Panel>
    </div>
  );
}
