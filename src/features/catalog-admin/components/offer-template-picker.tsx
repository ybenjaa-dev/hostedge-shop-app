"use client";
import { useMemo, useState } from "react";
import { Check, Store } from "lucide-react";
import { OFFER_TEMPLATES, type OfferTemplate } from "@/lib/offer-templates";
import { OfferCards } from "@/features/checkout/components/offer-cards";
import { StoreProvider, type ClientStore } from "@/features/checkout/store-context";
import { offersFor, type BundleRule } from "@/lib/pricing";
import { BRAND } from "@/lib/brand";
import { DICT } from "@/lib/dict";
import { dirOf } from "@/lib/i18n-core";

const noop = () => {};

/** The real offer cards (the same component and theme as the shop) with sample prices, so the choice is what customers will actually see. */
function RealPreview({ id, currency, lang, image }: { id: OfferTemplate; currency: string; lang: string; image?: string | null }) {
  const store = useMemo(() => ({ lang, currency, codMode: true, placement: "inline", codFee: 0, defaultShippingFee: 0, freeThreshold: 0, taxRateBp: 0, taxInclusive: true, country: "MA", countries: ["MA"], whatsapp: "", bundlesInForm: false, dict: DICT[lang] ?? DICT.en }) as unknown as ClientStore, [lang, currency]);
  const cards = useMemo(() => {
    const rules: BundleRule[] = [
      { productId: "demo", minQty: 2, percent: 0, price: 22900, label: null, popular: true, image: null } as unknown as BundleRule,
      { productId: "demo", minQty: 3, percent: 0, price: 31900, label: null, popular: false, image: null } as unknown as BundleRule,
    ];
    return offersFor("demo", 12900, rules);
  }, []);
  const fmt = (n: number) => `${(n / 100).toFixed(0)} ${currency}`;
  return (
    <StoreProvider value={store}>
      <div aria-hidden inert className={`${BRAND.themeClass} pointer-events-none min-h-0! select-none rounded-xl bg-bg p-3`} dir={dirOf(lang)}>
        <OfferCards offers={cards} qty={2} setQty={noop} maxQty={99} fmt={fmt} customQty={false} setCustomQty={noop} template={id} fallbackImage={image} />
      </div>
    </StoreProvider>
  );
}

const bar = "rounded-[3px] bg-current";
/** Tiny wireframe of each layout, so options can be compared at a glance without six full previews. */
function Sketch({ id }: { id: OfferTemplate | "" }) {
  const row = (i: number, h = "h-2.5") => <span key={i} className={`${bar} ${h} w-full ${i === 1 ? "opacity-80" : "opacity-30"}`} />;
  return (
    <span aria-hidden className="flex h-12 w-full flex-col justify-center gap-1">
      {id === "list" && [0, 1, 2].map((i) => row(i))}
      {id === "tiles" && <span className="flex h-full gap-1">{[0, 1, 2].map((i) => row(i, "h-full"))}</span>}
      {id === "photo" && <span className="flex h-full gap-1">{[0, 1, 2].map((i) => <span key={i} className={`flex w-full flex-col gap-1 ${i === 1 ? "opacity-80" : "opacity-30"}`}><span className={`${bar} flex-1`} /><span className={`${bar} h-1.5`} /></span>)}</span>}
      {id === "pills" && <span className="flex gap-1">{[0, 1, 2].map((i) => <span key={i} className={`h-4 w-full rounded-full bg-current ${i === 1 ? "opacity-80" : "opacity-30"}`} />)}</span>}
      {id === "highlight" && <><span className={`${bar} h-6 w-full opacity-80`} /><span className="flex gap-1">{[0, 2].map((i) => row(i, "h-3"))}</span></>}
      {id === "" && <span className="mx-auto grid size-10 place-items-center rounded-full border-2 border-dashed border-current opacity-50"><Store className="size-5" /></span>}
    </span>
  );
}

/** Compact radio tiles for the offer-card layout with one description for the selection. `allowDefault` adds "Use the store default" (per-product override); `preview` shows the real design of the choice. Submits `name`. */
export function OfferTemplatePicker({ name, value, allowDefault, defaultLabel, onChange, preview, currency = "MAD", lang = "en", image }: { name: string; value: string; allowDefault?: boolean; defaultLabel?: string; onChange?: (v: string) => void; preview?: boolean; currency?: string; lang?: string; image?: string | null }) {
  const [v, setV] = useState(value);
  const items: { id: OfferTemplate | ""; name: string; hint: string }[] = [
    ...(allowDefault ? [{ id: "" as const, name: "Store default", hint: defaultLabel ? `Currently “${defaultLabel}”. Change it under Settings → Offers.` : "Follows the store-wide choice." }] : []),
    ...OFFER_TEMPLATES,
  ];
  const current = items.find((it) => it.id === v) ?? items[0]!;
  return (
    <fieldset className="@container">
      <legend className="sr-only">Offer card layout</legend>
      <input type="hidden" name={name} value={v} />
      <div className="grid grid-cols-2 gap-2 @md:grid-cols-3 @3xl:grid-cols-6">
        {items.map((it) => {
          const on = v === it.id;
          return (
            <label key={it.id || "default"} className={`relative flex cursor-pointer flex-col gap-2 rounded-xl border-2 p-2.5 transition focus-within:outline focus-within:outline-2 focus-within:outline-brand ${on ? "border-brand bg-brand-soft" : "border-line bg-surface hover:border-ink/30"}`}>
              <input type="radio" className="sr-only" name={`${name}-ui`} checked={on} onChange={() => { setV(it.id); onChange?.(it.id); }} />
              <span className={on ? "text-brand" : "text-muted"}><Sketch id={it.id} /></span>
              <span className="text-center text-xs font-bold leading-tight">{it.name}</span>
              {on && <span className="absolute -end-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-brand text-brand-ink"><Check className="size-3" strokeWidth={3.5} aria-hidden /></span>}
            </label>
          );
        })}
      </div>
      <p className="mt-2 text-sm text-muted" aria-live="polite">{current.hint}</p>
      {preview && current.id && <div className="mx-auto mt-3 max-w-md rounded-2xl border border-dashed border-line bg-sunken/50 p-3"><RealPreview id={current.id} currency={currency} lang={lang} image={image} /></div>}
    </fieldset>
  );
}
