"use client";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { DataTable } from "@/features/settings/components/table";
import { AdminForm } from "@/features/admin/components/admin-form";
import { Field } from "@/features/admin/components/fields";
import { bulkRegionAction, saveCitiesAction } from "../actions";
import { Select } from "@/components/ui/select";

export type CityView = { id: string; name: string; region: string | null; fee: string; freeAbove: string; codAvailable: boolean; defaultCarrier: string | null };
type CarrierOpt = { id: string; name: string };
type Mode = "all" | "nocod" | "custom";
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function CitiesEditor({ country, currency, cities, carriers }: { country: string; currency: string; cities: CityView[]; carriers: CarrierOpt[] }) {
  const regions = [...new Set(cities.map((c) => c.region).filter((r): r is string => !!r))].sort();
  const [q, setQ] = useState("");
  const [region, setRegion] = useState("");
  const [mode, setMode] = useState<Mode>("all");
  const noCod = cities.filter((c) => !c.codAvailable).length;
  const custom = cities.filter((c) => c.fee !== "" || c.freeAbove !== "").length;
  const visible = useMemo(() => {
    const n = norm(q.trim());
    return new Set(cities.filter((c) => (!n || norm(c.name).includes(n)) && (!region || c.region === region) && (mode === "all" || (mode === "nocod" ? !c.codAvailable : c.fee !== "" || c.freeAbove !== ""))).map((c) => c.id));
  }, [cities, q, region, mode]);
  const chips: [Mode, string][] = [["all", `All ${cities.length}`], ["nocod", `COD off ${noCod}`], ["custom", `Custom fee ${custom}`]];
  return (
    <div className="space-y-6">
      {regions.length > 0 && (
        <details className="group rounded-2xl border border-line bg-surface">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 font-bold [&::-webkit-details-marker]:hidden">
            <span>Apply to a whole region<span className="ms-2 text-xs font-normal text-muted">fee, free-shipping threshold, COD and carrier in one go</span></span>
            <span aria-hidden className="text-muted transition group-open:rotate-180">⌄</span>
          </summary>
          <div className="border-t border-line p-4">
            <AdminForm action={bulkRegionAction} submitLabel="Apply to region" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
              <input type="hidden" name="country" value={country} />
              <Field label="Region"><Select name="region" className="field" required defaultValue=""><option value="" disabled>Choose…</option>{regions.map((r) => <option key={r}>{r}</option>)}</Select></Field>
              <Field label={`Fee (${currency})`}><input name="fee" inputMode="decimal" className="field num" placeholder="keep" /></Field>
              <Field label={`Free above (${currency})`}><input name="free" inputMode="decimal" className="field num" placeholder="keep" /></Field>
              <Field label="COD"><Select name="cod" className="field" defaultValue=""><option value="">keep</option><option value="1">Available</option><option value="0">Not available</option></Select></Field>
              <Field label="Default carrier"><Select name="dc" className="field" defaultValue=""><option value="">keep</option><option value="none">None</option>{carriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
            </AdminForm>
          </div>
        </details>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a city…" aria-label="Search cities" className="field !ps-9" />
        </div>
        {regions.length > 0 && <Select value={region} onChange={(e) => setRegion(e.target.value)} aria-label="Filter by region" className="field !w-auto"><option value="">All regions</option>{regions.map((r) => <option key={r}>{r}</option>)}</Select>}
        <div role="group" aria-label="Quick filter" className="flex flex-wrap gap-1.5">
          {chips.map(([id, label]) => <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)} className={`rounded-full border px-3 py-1.5 text-sm font-bold ${mode === id ? "border-brand bg-brand-soft text-brand" : "border-line hover:border-ink/40"}`}>{label}</button>)}
        </div>
      </div>

      <AdminForm action={saveCitiesAction} submitLabel="Save cities" sticky>
        <input type="hidden" name="ids" value={cities.map((c) => c.id).join(",")} />
        <p className="text-xs text-muted">Empty fee = store default fee; empty free-above = store threshold. Amounts in {currency}. {visible.size < cities.length && <b className="text-ink">Showing {visible.size} of {cities.length} — hidden cities are still saved unchanged.</b>}</p>
        <DataTable minWidth="44rem" head={["City", `Fee (${currency})`, "Free above", "COD", "Default carrier"]}>
          {cities.map((c) => (
            <tr key={c.id} style={visible.has(c.id) ? undefined : { display: "none" }}>
              <td className="font-semibold">{c.name}{c.region && <span className="block text-xs font-normal text-muted">{c.region}</span>}</td>
              <td><input aria-label={`Fee ${c.name}`} name={`fee:${c.id}`} defaultValue={c.fee} inputMode="decimal" placeholder="default" className="field num !min-h-10 !py-1.5" /></td>
              <td><input aria-label={`Free above ${c.name}`} name={`free:${c.id}`} defaultValue={c.freeAbove} inputMode="decimal" placeholder="default" className="field num !min-h-10 !py-1.5" /></td>
              <td><Select aria-label={`COD ${c.name}`} name={`cod:${c.id}`} defaultValue={c.codAvailable ? "1" : "0"} className="field !min-h-10 !py-1.5"><option value="1">Yes</option><option value="0">No</option></Select></td>
              <td><Select aria-label={`Default carrier ${c.name}`} name={`dc:${c.id}`} defaultValue={c.defaultCarrier ?? ""} className="field !min-h-10 !py-1.5"><option value="">None</option>{carriers.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</Select></td>
            </tr>
          ))}
        </DataTable>
        {visible.size === 0 && <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">No city matches these filters.</p>}
      </AdminForm>
    </div>
  );
}
