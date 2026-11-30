import { redirect } from "next/navigation";
import { getSettings } from "@/lib/settings";
import { assertNotBlocked } from "@/features/visitors/guard";
import { getT } from "@/lib/i18n";
import { listCategories, listPages } from "@/features/catalog/queries";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { WhatsAppFab } from "@/components/whatsapp-fab";
import { StoreProvider } from "@/features/checkout/store-context";
import { DICT } from "@/lib/dict";
import { tr } from "@/lib/i18n-core";
import { clientDict } from "@/lib/client-dict";
import { CartDrawer } from "@/features/checkout/components/cart-drawer";
import { footerSettings, ownerFooterText } from "@/features/storefront/owner-settings";
import { FooterExtras, HeaderToggles } from "@/features/storefront/theme-extras";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  if (!s.setupDone) redirect("/setup");
  await assertNotBlocked();
  const { lang, t } = await getT();
  const [cats, pages] = await Promise.all([listCategories(), listPages()]);
  const ann = s.announcement.enabled ? tr(s.announcement.text, lang) : "";
  const store = { lang, currency: s.store.currency, codMode: s.checkout.codMode, placement: s.checkout.formPlacement, codFee: s.checkout.codFee, defaultShippingFee: s.checkout.defaultShippingFee, freeThreshold: s.checkout.freeShippingThreshold, taxRateBp: s.store.taxRateBp, taxInclusive: s.store.taxInclusive, country: s.store.country, countries: s.store.countries, whatsapp: s.store.whatsapp, bundlesInForm: s.checkout.bundlesInForm, dict: clientDict(DICT[lang]) };
  return (
    <StoreProvider value={store}>
      <div className="nh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:z-[200] focus:bg-brand focus:px-4 focus:py-2 focus:text-brand-ink">{t("common.skip")}</a>
      <HeaderToggles header={s.header} footer={s.footer} />
      <SiteHeader s={s} lang={lang} t={t} categories={cats.map((c) => ({ slug: c.slug, name: c.name, count: c.count }))} />
      <div className="nh-main">
        {ann && <p className="micro border-b border-line px-4 py-2 text-center">{s.announcement.href ? <a href={s.announcement.href} className="ulink">{ann}</a> : ann}</p>}
        <main id="main">{children}</main>
        <SiteFooter s={footerSettings(s)} lang={lang} t={ownerFooterText(t, s, lang)} pages={s.footer.showPages ? pages : []} categories={s.footer.showCategories ? cats.map((c) => ({ slug: c.slug, name: c.name })) : []} />
      <FooterExtras s={s} lang={lang} />
      </div>
      <WhatsAppFab number={s.store.whatsapp} label={t("common.whatsapp")} />
      {!s.checkout.codMode && <CartDrawer currency={s.store.currency} lang={lang} threshold={s.checkout.freeShippingThreshold} labels={{ title: t("cart.title"), empty: t("cart.empty"), view: t("cart.view"), checkout: t("cart.checkout"), remove: t("cart.remove"), subtotal: t("cod.subtotal"), freeHint: t("cod.freeShipHint", { amount: "{amount}" }), freeOk: t("cod.freeShipOk"), close: t("cod.close") }} />}
      </div>
    </StoreProvider>
  );
}
