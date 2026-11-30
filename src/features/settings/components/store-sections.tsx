import { getEnv } from "@/lib/env";
import { getCapiSecrets, lastChars } from "@/features/tracking/capi";
import { sendTestEventAction, retryEventsAction } from "@/features/tracking/actions";
import { ActionButton } from "./action-button";
import { DataTable } from "./table";
import { AdminForm } from "@/features/admin/components/admin-form";
import { Field, I18nField, ImageField, Toggle } from "@/features/admin/components/fields";
import Link from "next/link";
import { headers } from "next/headers";
import { Ghost, MessageCircle, Music2 } from "lucide-react";
import { Facebook, Instagram, XIcon, Youtube } from "@/components/social-icons";
import { CopyInput, SecretInput, SeoFields, StatusCard, TemplateField, UnitInput } from "./inputs";
import { Panel } from "@/features/admin/components/ui";
import type { Settings } from "@/lib/settings";
import { CURRENCIES, formatMoney, toMajorString } from "@/lib/money";
import { COUNTRIES } from "@/lib/phone";
import { allLangMetas, allLangs, labelOf } from "@/lib/i18n-core";
import { DEFAULT_STATUS_DEFS, ORDER_STATUSES } from "@/lib/order-status";
import { saveStore, saveSocial, saveCheckout, saveAnalytics, saveStatuses, saveTemplates, saveEngage } from "../actions/save";
import { Select } from "@/components/ui/select";

export function StoreSection({ s }: { s: Settings }) {
  const st = s.store;
  return (
    <AdminForm action={saveStore} submitLabel="Save store settings" sticky>
      <Panel title="Logo & icon">
        <p className="mb-4 text-sm text-muted">Your brand picture. It is the same logo and favicon you see in <Link href="/admin/appearance" className="font-bold text-brand underline">Appearance</Link> — change it in either place. Pick from the media library or upload a new file.</p>
        <div className="grid gap-6 sm:grid-cols-2">
          <ImageField label="Logo" name="logo" value={s.branding.logo} size="size-28" hint="Shown in the header, footer and invoices. Transparent PNG, WebP or SVG, at least 400 px wide." />
          <ImageField label="Favicon / app icon" name="favicon" value={s.branding.favicon} size="size-28" hint="Square, at least 192×192 px. Used in browser tabs and when the store is installed as an app." />
        </div>
      </Panel>
      <Panel title="Identity">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Store name" htmlFor="name"><input id="name" name="name" defaultValue={st.name} required maxLength={80} className="field" /></Field>
          <Field label="Contact email" htmlFor="email" hint="Shown in the footer and used as the push-notification contact."><input id="email" name="email" type="email" defaultValue={st.email} className="field" autoComplete="off" placeholder="hello@yourstore.com" /></Field>
        </div>
        <div className="mt-4"><I18nField label="Tagline" name="tagline" value={st.tagline} hint="One short line under your name — also the fallback search description." /></div>
      </Panel>
      <Panel title="Region & currency">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Home country" htmlFor="country">
            <Select id="country" name="country" defaultValue={st.country} className="field">{COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.flag} {c.name.en}</option>)}</Select>
          </Field>
          <Field label="Currency" htmlFor="currency" hint="Changing currency does not convert existing prices.">
            <Select id="currency" name="currency" defaultValue={st.currency} className="field">{Object.entries(CURRENCIES).map(([k, v]) => <option key={k} value={k}>{k} — {v.name}</option>)}</Select>
          </Field>
          <Field label="Default language" htmlFor="defaultLang" hint="Shown to first-time visitors.">
            <Select id="defaultLang" name="defaultLang" defaultValue={st.defaultLang} className="field">{allLangs().map((l) => <option key={l} value={l}>{labelOf(l)}</option>)}</Select>
          </Field>
          <fieldset>
            <legend className="label">Languages offered</legend>
            <div className="flex flex-wrap gap-2">{allLangs().map((l) => (
              <label key={l} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm font-semibold has-[:checked]:border-brand has-[:checked]:bg-brand-soft"><input type="checkbox" name="langs" value={l} defaultChecked={st.langs.includes(l)} className="size-4 accent-[var(--brand)]" />{labelOf(l)}</label>
            ))}</div>
            <p className="mt-1 text-xs text-muted">The default language is always on.</p>
          </fieldset>
        </div>
        <fieldset className="mt-5">
          <legend className="label">Countries you deliver to</legend>
          <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 md:grid-cols-3">{COUNTRIES.map((c) => (
            <label key={c.code} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand-soft"><input type="checkbox" name="countries" value={c.code} defaultChecked={st.countries.includes(c.code)} className="size-4 accent-[var(--brand)]" /><span aria-hidden>{c.flag}</span>{c.name.en}</label>
          ))}</div>
        </fieldset>
      </Panel>
      <Panel title="Contact details">
        <p className="mb-4 text-sm text-muted">Shown in the storefront footer and on the contact blocks.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="WhatsApp number" htmlFor="whatsapp" hint="With country code, e.g. +212612345678. Powers the WhatsApp button."><input id="whatsapp" name="whatsapp" defaultValue={st.whatsapp} inputMode="tel" dir="ltr" className="field" placeholder="+212612345678" /></Field>
          <Field label="Phone numbers" htmlFor="phones" hint="One per line. The first one appears in the header."><textarea id="phones" name="phones" rows={3} defaultValue={st.phones.join("\n")} dir="ltr" className="field" placeholder="+212522000000" /></Field>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <I18nField label="Address" name="address" value={st.address} textarea rows={2} />
          <I18nField label="Opening hours" name="hours" value={st.hours} textarea rows={2} hint="e.g. Mon–Sat, 9:00–18:00" />
        </div>
      </Panel>
      <Panel title="Tax">
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Field label="Tax rate" htmlFor="tax" hint="Use 0 to turn tax off (e.g. 20 for 20% VAT)."><UnitInput id="tax" name="tax" unit="%" defaultValue={String(st.taxRateBp / 100)} /></Field>
          <div className="sm:pt-6"><Toggle name="taxInclusive" label="Prices already include tax" hint="Off: tax is added on top at checkout." defaultChecked={st.taxInclusive} /></div>
        </div>
      </Panel>
    </AdminForm>
  );
}

const SOCIAL = [
  ["instagram", "Instagram", Instagram, "https://instagram.com/yourstore"], ["facebook", "Facebook", Facebook, "https://facebook.com/yourstore"], ["tiktok", "TikTok", Music2, "https://tiktok.com/@yourstore"],
  ["snapchat", "Snapchat", Ghost, "https://snapchat.com/add/yourstore"], ["youtube", "YouTube", Youtube, "https://youtube.com/@yourstore"], ["x", "X (Twitter)", XIcon, "https://x.com/yourstore"],
  ["whatsappChannel", "WhatsApp channel", MessageCircle, "https://whatsapp.com/channel/…"],
] as const;
export function SocialSection({ s }: { s: Settings }) {
  const linked = SOCIAL.filter(([k]) => s.social[k]).length;
  return (
    <AdminForm action={saveSocial} submitLabel="Save social links" sticky>
      <Panel title="Social links" actions={<span className="num rounded-full bg-sunken px-2.5 py-1 text-xs font-bold text-muted">{linked}/{SOCIAL.length} linked</span>}>
        <p className="mb-4 text-sm text-muted">Icons appear in the storefront footer. Paste the full link to your page; leave a field empty to hide that icon.</p>
        <div className="grid gap-4 sm:grid-cols-2">{SOCIAL.map(([k, label, Icon, ph]) => (
          <div key={k}>
            <label className="label" htmlFor={`soc-${k}`}>{label}</label>
            <div className="relative">
              <Icon className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <input id={`soc-${k}`} name={k} type="url" inputMode="url" placeholder={ph} defaultValue={s.social[k]} dir="ltr" maxLength={300} className="field" style={{ paddingInlineStart: "2.5rem" }} />
            </div>
          </div>
        ))}</div>
      </Panel>
    </AdminForm>
  );
}

const PLACEMENTS = [
  ["inline", "Opens on tap", "The form opens under the product when the customer taps “Order now”."],
  ["inline-open", "Always visible", "The form is already open on the product page — fewest taps."],
  ["popup", "Popup", "A pop-up (bottom sheet on phones) over the product page."],
  ["page", "Separate page", "Customers go to a dedicated checkout page."],
] as const;
export function CheckoutSection({ s }: { s: Settings }) {
  const c = s.checkout, cur = s.store.currency;
  const m = (n: number) => toMajorString(n, cur);
  return (
    <AdminForm action={saveCheckout} submitLabel="Save checkout settings" sticky>
      <Panel title="Ordering mode">
        <Toggle name="codMode" label="Cash on Delivery mode" defaultChecked={c.codMode}
          hint="ON: a one-tap COD order form on every product and no cart. OFF: classic cart and checkout." />
      </Panel>
      <Panel title="Fees & shipping">
        <p className="mb-4 text-sm text-muted">Amounts are in <b>{cur}</b>. Cities can override the shipping fee under the <Link href="/admin/settings?tab=cities" className="font-bold text-brand underline">Cities</Link> tab.</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Cash-on-delivery fee" htmlFor="codFee" hint="Added to each COD order. 0 = none."><UnitInput id="codFee" name="codFee" unit={cur} defaultValue={m(c.codFee)} /></Field>
          <Field label="Free shipping from" htmlFor="fst" hint="Order total that ships free. 0 = never free."><UnitInput id="fst" name="freeShippingThreshold" unit={cur} defaultValue={m(c.freeShippingThreshold)} /></Field>
          <Field label="Default shipping fee" htmlFor="dsf" hint="Used when a city has no fee of its own."><UnitInput id="dsf" name="defaultShippingFee" unit={cur} defaultValue={m(c.defaultShippingFee)} /></Field>
        </div>
      </Panel>
      <Panel title="Order form">
        <fieldset>
          <legend className="label">Where the order form appears</legend>
          <div className="grid gap-2 sm:grid-cols-2">{PLACEMENTS.map(([v, t, d]) => (
            <label key={v} className="flex cursor-pointer gap-3 rounded-xl border border-line bg-surface p-3 transition hover:border-ink/30 has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand">
              <input type="radio" name="formPlacement" value={v} defaultChecked={c.formPlacement === v} className="mt-1 accent-[var(--brand)]" />
              <span><span className="block font-bold">{t}</span><span className="text-xs text-muted">{d}</span></span>
            </label>
          ))}</div>
        </fieldset>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Toggle name="confirmationStep" label="Confirmation step" hint="Show a review screen before the order is sent." defaultChecked={c.confirmationStep} />
          <Toggle name="bundlesInForm" label="Quantity bundles in the form" hint="Offer “buy N, save P%” inside the order form." defaultChecked={c.bundlesInForm} />
          <Toggle name="reviewsAutoApprove" label="Auto-approve reviews" hint="Off: new reviews wait in the moderation queue." defaultChecked={c.reviewsAutoApprove} />
        </div>
      </Panel>
      <Panel title="Fake & duplicate order protection">
        <p className="mb-4 text-sm text-muted">Blocks repeat submissions and spam. The defaults suit most stores.</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Duplicate-order window" htmlFor="dw" hint="Same phone + same items inside this window counts as a duplicate. 0 = off."><UnitInput id="dw" name="duplicateWindowMin" type="number" inputMode="numeric" unit="min" min={0} max={1440} defaultValue={c.duplicateWindowMin} /></Field>
          <Field label="Orders per IP address" htmlFor="rip" hint="Most orders one connection can place per hour."><UnitInput id="rip" name="ratePerHourPerIp" type="number" inputMode="numeric" unit="/ hour" min={1} max={1000} defaultValue={c.ratePerHourPerIp} /></Field>
          <Field label="Orders per phone number" htmlFor="rph" hint="Most orders one phone can place per day."><UnitInput id="rph" name="ratePerDayPerPhone" type="number" inputMode="numeric" unit="/ day" min={1} max={1000} defaultValue={c.ratePerDayPerPhone} /></Field>
        </div>
      </Panel>
    </AdminForm>
  );
}

function Status({ on }: { on: boolean }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${on ? "bg-ok/10 text-ok" : "bg-sunken text-muted"}`}><span className="size-1.5 rounded-full bg-current" />{on ? "Server tracking on" : "Needs pixel + token"}</span>;
}
function AnalyticsInput({ k, label, ph, value }: { k: keyof Settings["analytics"]; label: string; ph: string; value: string }) {
  return (
    <Field label={label} htmlFor={`an-${k}`} hint={value ? "Active — the pixel loads on every page." : "Not connected."}><input id={`an-${k}`} name={k} defaultValue={value} placeholder={ph} pattern="[A-Za-z0-9_\-]{3,40}" maxLength={40} dir="ltr" className="field" autoComplete="off" /></Field>
  );
}
export async function AnalyticsSection({ s }: { s: Settings }) {
  const a = s.analytics;
  const secrets = await getCapiSecrets();
  const log = await getEnv().DB.prepare("SELECT t.event, t.platform, t.status, t.http_status AS http, t.response, t.attempts, t.updated_at AS at, o.number AS number FROM tracking_events t LEFT JOIN orders o ON o.id = t.order_id ORDER BY t.updated_at DESC LIMIT 30").all<{ event: string; platform: string; status: string; http: number | null; response: string | null; attempts: number; at: number; number: string | null }>();
  const failed = log.results.filter((r) => r.status === "error").length;
  return (
    <>
      <AdminForm action={saveAnalytics} submitLabel="Save tracking settings" sticky>
        <Panel title="Tracking IDs"><p className="mb-4 text-sm text-muted">Only the ID, not the full script. Letters, numbers, - and _ (3–40 chars).</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <AnalyticsInput k="metaPixel" label="Meta (Facebook) Pixel ID" ph="1234567890" value={a.metaPixel} /><AnalyticsInput k="tiktokPixel" label="TikTok Pixel ID" ph="C1ABCDEF" value={a.tiktokPixel} />
            <AnalyticsInput k="ga" label="Google Analytics ID" ph="G-XXXXXXXX" value={a.ga} /><AnalyticsInput k="snapPixel" label="Snapchat Pixel ID" ph="a1b2c3d4-…" value={a.snapPixel} />
          </div>
        </Panel>
        <Panel title="Server-side tracking (Conversions API)">
          <p className="mb-4 text-sm text-muted">Browsers and ad-blockers lose a lot of events. With an access token, every order is also sent from the server — matched to the browser pixel so it is never counted twice — and you decide when a sale really counts.</p>
          <fieldset className="mb-5">
            <legend className="label">Count a sale (Purchase) when the order is…</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {([["placed", "Placed", "Fastest signal, includes fake and unreachable orders."], ["confirmed", "Confirmed", "After your team phoned the customer. Best balance for COD."], ["delivered", "Delivered", "Only real, paid deliveries. Slowest, cleanest data."]] as const).map(([v, t, d]) => (
                <label key={v} className="flex cursor-pointer gap-3 rounded-xl border border-line bg-surface p-3 has-[:checked]:border-brand has-[:checked]:bg-brand-soft"><input type="radio" name="purchaseWhen" value={v} defaultChecked={a.capi.purchaseWhen === v} className="mt-1 accent-[var(--brand)]" /><span><span className="block font-bold">{t}</span><span className="text-xs text-muted">{d}</span></span></label>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">Until then the browser pixel sends a <b>Lead</b> instead of a purchase, so ad platforms don’t optimise for orders that never ship.</p>
          </fieldset>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-3 rounded-2xl border border-line p-4">
              <div className="flex items-center justify-between gap-2"><h3 className="display font-extrabold">Meta (Facebook / Instagram)</h3><Status on={!!a.metaPixel && !!secrets.meta} /></div>
              <Field label="Conversions API access token" htmlFor="metaToken" hint={secrets.meta ? `Saved (${lastChars(secrets.meta)}). Leave empty to keep it.` : "Events Manager → your pixel → Settings → Conversions API → Generate access token."}><SecretInput id="metaToken" name="metaToken" placeholder={secrets.meta ? "••••••••••" : "EAAB…"} /></Field>
              {secrets.meta && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="clearMeta" value="1" className="accent-[var(--brand)]" />Remove the saved token</label>}
              <Field label="Test event code (optional)" htmlFor="metaTestCode" hint="From Events Manager → Test events. Remove it when you go live."><input id="metaTestCode" name="metaTestCode" defaultValue={a.capi.metaTestCode} maxLength={40} className="field" dir="ltr" placeholder="TEST12345" /></Field>
            </div>
            <div className="space-y-3 rounded-2xl border border-line p-4">
              <div className="flex items-center justify-between gap-2"><h3 className="display font-extrabold">TikTok</h3><Status on={!!a.tiktokPixel && !!secrets.tiktok} /></div>
              <Field label="Events API access token" htmlFor="tiktokToken" hint={secrets.tiktok ? `Saved (${lastChars(secrets.tiktok)}). Leave empty to keep it.` : "TikTok Events Manager → your pixel → Settings → Generate access token."}><SecretInput id="tiktokToken" name="tiktokToken" placeholder={secrets.tiktok ? "••••••••••" : "token"} /></Field>
              {secrets.tiktok && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="clearTiktok" value="1" className="accent-[var(--brand)]" />Remove the saved token</label>}
              <Field label="Test event code (optional)" htmlFor="tiktokTestCode" hint="From the Test Events tab. Remove it when you go live."><input id="tiktokTestCode" name="tiktokTestCode" defaultValue={a.capi.tiktokTestCode} maxLength={40} className="field" dir="ltr" placeholder="TEST12345" /></Field>
            </div>
          </div>
          <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface p-3"><input type="checkbox" name="statusEvents" value="1" defaultChecked={a.capi.statusEvents} className="mt-1 size-4 accent-[var(--brand)]" /><span><span className="block font-bold">Also send order-status events</span><span className="text-xs text-muted">OrderConfirmed, OrderDelivered and OrderReturned as custom events, so you can build audiences (e.g. exclude returners) and see your real delivery rate in Ads Manager.</span></span></label>
        </Panel>
      </AdminForm>
      <Panel title="Server events" actions={<div className="flex gap-2">
        {a.metaPixel && secrets.meta && <ActionButton action={sendTestEventAction} fields={{ platform: "meta" }}>Test Meta</ActionButton>}
        {a.tiktokPixel && secrets.tiktok && <ActionButton action={sendTestEventAction} fields={{ platform: "tiktok" }}>Test TikTok</ActionButton>}
        {failed > 0 && <ActionButton action={retryEventsAction} className="btn btn-outline btn-sm">Retry {failed} failed</ActionButton>}
      </div>}>
        {log.results.length === 0 ? <p className="text-sm text-muted">Nothing sent yet. Add a token above, press <b>Test</b>, then place an order.</p> : (
          <DataTable minWidth="44rem" head={["When", "Platform", "Event", "Order", "Result"]}>
            {log.results.map((r, i) => (
              <tr key={i}>
                <td className="whitespace-nowrap text-muted">{new Date(r.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                <td className="capitalize">{r.platform}</td><td className="font-semibold">{r.event}</td><td className="num">{r.number ? `#${r.number}` : <span className="text-muted">test</span>}</td>
                <td><span className={`font-bold ${r.status === "error" ? "text-danger" : "text-ok"}`}>{r.status === "error" ? `Failed${r.http ? ` (${r.http})` : ""}` : r.status === "test" ? "Test sent" : "Sent"}</span>{r.status === "error" && r.response && <span className="block max-w-xs truncate text-xs text-muted" title={r.response}>{r.response}</span>}</td>
              </tr>
            ))}
          </DataTable>
        )}
      </Panel>
    </>
  );
}

export function StatusesSection({ s }: { s: Settings }) {
  const langs = allLangs().map((l) => ({ id: l, dir: (allLangMetas().find((m) => m.code === l)?.dir ?? "ltr") as "ltr" | "rtl" }));
  return (
    <AdminForm action={saveStatuses} submitLabel="Save order statuses" sticky>
      <p className="text-sm text-muted">Rename each order status and pick its colour — they appear on orders, filters and reports. The pill shows how it will look. Clear a label to go back to the default.</p>
      <div className="grid gap-4 lg:grid-cols-2">
        {ORDER_STATUSES.map((st) => {
          const def = DEFAULT_STATUS_DEFS[st], ov = s.statuses[st];
          const defaults = Object.fromEntries(langs.map((l) => [l.id, (def.label as Record<string, string>)[l.id] ?? ""]));
          const labels = Object.fromEntries(langs.map((l) => [l.id, (ov?.label as Record<string, string> | undefined)?.[l.id] ?? defaults[l.id] ?? ""]));
          return <StatusCard key={st} code={st} color={ov?.color ?? def.color} defaultColor={def.color} labels={labels} defaults={defaults} langs={langs} />;
        })}
      </div>
    </AdminForm>
  );
}

const TPL: [keyof Settings["templates"], string, string][] = [
  ["confirm", "Order confirmation", "Sent when your team asks the customer to confirm a new order."],
  ["shipped", "Shipped", "Sent when the order is handed to the carrier."],
  ["delivered", "Delivered", "Sent after delivery to say thanks."],
  ["followup", "Abandoned-cart follow-up", "Sent to customers who started an order but did not finish."],
];
export function TemplatesSection({ s }: { s: Settings }) {
  const cur = s.store.currency;
  const placeholders = [
    { key: "name", label: "Customer name", sample: "Sara" }, { key: "store", label: "Store name", sample: s.store.name }, { key: "order", label: "Order number", sample: "#1042" },
    { key: "total", label: "Order total", sample: formatMoney(24900, cur, "en") }, { key: "tracking", label: "Tracking link", sample: "yourstore.com/track/1042" },
  ];
  return (
    <AdminForm action={saveTemplates} submitLabel="Save message templates" sticky>
      <p className="text-sm text-muted">WhatsApp messages your team sends from the order page. Tap a placeholder to insert it where your cursor is; it is replaced with the real value when the message is sent.</p>
      {TPL.map(([k, label, desc]) => (
        <Panel key={k} title={label}>
          <p className="mb-3 text-sm text-muted">{desc}</p>
          <TemplateField name={k} label={`${label} message`} value={s.templates[k]} placeholders={placeholders} storeName={s.store.name} />
        </Panel>
      ))}
    </AdminForm>
  );
}

export async function EngageSection({ s }: { s: Settings }) {
  const e = s.engage;
  const h = await headers();
  const siteUrl = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host") ?? ""}`;
  return (
    <AdminForm action={saveEngage} submitLabel="Save" sticky>
      <Panel title="Search & link previews (SEO)">
        <SeoFields title={s.seo.title} description={s.seo.description} ogImage={s.seo.ogImage} storeName={s.store.name} tagline={s.store.tagline} siteUrl={siteUrl} />
        <div className="mt-5"><Toggle name="langUrls" label="Separate address for each language" hint="Each language gets its own URL (/ar, /fr, /en), hreflang tags and sitemap, so Google shows the right language to the right person." defaultChecked={e.langUrls} /></div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Sitemap address" htmlFor="u-sitemap" hint="Submit this in Google Search Console."><CopyInput id="u-sitemap" path="/sitemap.xml" /></Field>
          <Field label="Robots file" htmlFor="u-robots" hint="Tells search engines what they may visit."><CopyInput id="u-robots" path="/robots.txt" /></Field>
        </div>
      </Panel>
      <Panel title="Installable app">
        <Toggle name="pwa" label="Installable app (PWA)" hint="Customers can add the store to their home screen. Includes an offline page and faster repeat visits on weak connections." defaultChecked={e.pwa} />
        <p className="mt-3 text-sm text-muted">The app uses your store name, colours and the icon from <Link href="/admin/settings?tab=store" className="font-bold text-brand underline">Logo & icon</Link>. {e.pwa && <>App manifest: <code dir="ltr">/manifest.webmanifest</code></>}</p>
      </Panel>
      <Panel title="Push notifications">
        <Toggle name="push" label="Push notifications" hint="Ask visitors for permission, then send them messages from Push notifications." defaultChecked={e.push} />
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Ask after" htmlFor="pds" hint="Seconds on the site before asking (5–600). Never shown on the cart or checkout."><UnitInput id="pds" name="pushDelaySec" type="number" inputMode="numeric" unit="sec" min={5} max={600} defaultValue={e.pushDelaySec} /></Field>
          <Field label="Contact for push services" htmlFor="vs" hint="mailto:you@example.com or an https:// link. Empty = the store email."><input id="vs" name="vapidSubject" defaultValue={e.vapidSubject} maxLength={200} dir="ltr" className="field" placeholder="mailto:hello@yourstore.com" /></Field>
        </div>
        {e.vapidPublic && <div className="mt-4"><Field label="Public key (VAPID)" htmlFor="vk" hint="Generated automatically. Only needed if another service asks for it."><CopyInput id="vk" value={e.vapidPublic} /></Field></div>}
      </Panel>
      <Panel title="Visitors & privacy">
        <Toggle name="visitors" label="Visitor registry" hint="After the visitor accepts the privacy notice: country, city, device and a device fingerprint. Used to spot repeat fake orders and to target push messages." defaultChecked={e.visitors} />
        <p className="mt-4 rounded-xl bg-sunken p-3 text-xs leading-relaxed text-muted">Collecting IP, location and device data is personal-data processing (Morocco law 09-08, GDPR). Visitors see a notice and nothing is recorded until they accept; keep your privacy page up to date.</p>
      </Panel>
    </AdminForm>
  );
}
