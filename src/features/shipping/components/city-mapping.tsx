"use client";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { DataTable } from "@/features/settings/components/table";
import { AdminForm } from "@/features/admin/components/admin-form";
import { Field } from "@/features/admin/components/fields";
import { importCarrierCitiesAction, saveCarrierCitiesAction } from "../actions";

export type MapRow = { id: string; name: string; carrierCityId: string; fee: string };
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function CityMapping({ carrierId, carrierName, country, currency, rows, canImport }: { carrierId: string; carrierName: string; country: string; currency: string; rows: MapRow[]; canImport: boolean }) {
  const [q, setQ] = useState("");
  const [onlyUnmapped, setOnlyUnmapped] = useState(false);
  const unmapped = rows.filter((r) => !r.carrierCityId).length;
  const mappedPct = rows.length ? Math.round(((rows.length - unmapped) / rows.length) * 100) : 0;
  const visible = useMemo(() => {
    const n = norm(q.trim());
    return new Set(rows.filter((r) => (!n || norm(r.name).includes(n)) && (!onlyUnmapped || !r.carrierCityId)).map((r) => r.id));
  }, [rows, q, onlyUnmapped]);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3">
        <div className="min-w-40 flex-1">
          <p className="text-sm font-bold"><span className="num">{rows.length - unmapped}</span> of <span className="num">{rows.length}</span> cities mapped to {carrierName}</p>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-valuenow={mappedPct} aria-valuemin={0} aria-valuemax={100} aria-label="Mapped cities"><div className="h-full rounded-full bg-brand" style={{ width: `${mappedPct}%` }} /></div>
        </div>
        {canImport && (
          <AdminForm action={importCarrierCitiesAction} submitLabel={`Import from ${carrierName}`} className="shrink-0">
            <input type="hidden" name="carrierId" value={carrierId} />
            <input type="hidden" name="country" value={country} />
          </AdminForm>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a city…" aria-label="Search cities" className="field !ps-9" />
        </div>
        <button type="button" aria-pressed={onlyUnmapped} onClick={() => setOnlyUnmapped((v) => !v)} className={`rounded-full border px-3 py-1.5 text-sm font-bold ${onlyUnmapped ? "border-brand bg-brand-soft text-brand" : "border-line hover:border-ink/40"}`}>Unmapped only ({unmapped})</button>
      </div>
      <AdminForm action={saveCarrierCitiesAction} submitLabel="Save mapping" sticky>
        <input type="hidden" name="carrierId" value={carrierId} />
        <input type="hidden" name="country" value={country} />
        <input type="hidden" name="ids" value={rows.map((r) => r.id).join(",")} />
        <details className="rounded-2xl border border-line bg-surface">
          <summary className="flex min-h-12 cursor-pointer list-none items-center px-4 font-bold [&::-webkit-details-marker]:hidden">Paste a mapping<span className="ms-2 text-xs font-normal text-muted">optional — faster than typing IDs one by one</span></summary>
          <div className="border-t border-line p-4">
            <Field label="One per line: store city name, carrier city ID" hint="Matched by name (accents ignored). Overrides the fields below.">
              <textarea name="paste" rows={3} className="field num" placeholder={"Casablanca, 1\nRabat, 2"} />
            </Field>
          </div>
        </details>
        <DataTable minWidth="30rem" head={["Store city", `${carrierName} city ID`, `Fee override (${currency})`]}>
          {rows.map((r) => (
            <tr key={r.id} style={visible.has(r.id) ? undefined : { display: "none" }}>
              <td className="font-semibold">{r.name}{!r.carrierCityId && <span className="ms-2 rounded-full bg-danger/10 px-2 py-0.5 text-[11px] font-bold text-danger">Unmapped</span>}</td>
              <td><input aria-label={`${r.name} carrier city ID`} name={`cc:${r.id}`} defaultValue={r.carrierCityId} className="field num !min-h-10 !py-1.5" /></td>
              <td><input aria-label={`${r.name} fee override`} name={`ccfee:${r.id}`} defaultValue={r.fee} inputMode="decimal" placeholder="none" className="field num !min-h-10 !py-1.5" /></td>
            </tr>
          ))}
        </DataTable>
        {visible.size === 0 && <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">No city matches these filters.</p>}
      </AdminForm>
    </div>
  );
}
