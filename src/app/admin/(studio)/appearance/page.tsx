import { requirePerm } from "@/lib/auth";
import { DEFAULT_SETTINGS, getSettings } from "@/lib/settings";
import { getExtra } from "@/lib/appearance-extra-server";
import { listCategories, listPages, listProducts, listReviews } from "@/features/catalog/queries";
import { AppearanceEditor } from "@/features/appearance/components/editor";

export const metadata = { title: "Appearance" };

export default async function AppearancePage() {
  await requirePerm("appearance.edit");
  const [s, extra, cats, featured, best, reviews, pages] = await Promise.all([
    getSettings(), getExtra(), listCategories(),
    listProducts({ featured: true, perPage: 8 }), listProducts({ bestsellers: true, perPage: 8 }), listReviews({ limit: 6 }), listPages(),
  ]);
  // the preview only needs what the storefront chrome reads — keep keys, pixels and templates out of the client
  const base = { ...DEFAULT_SETTINGS, store: s.store, social: s.social, checkout: s.checkout, branding: s.branding, hero: s.hero, home: s.home, header: s.header, announcement: s.announcement, footer: s.footer, trust: s.trust, setupDone: true };
  return (
    <AppearanceEditor
      original={DEFAULT_SETTINGS.branding}
      initial={{
        branding: s.branding, hero: s.hero, home: s.home, announcement: s.announcement, footer: s.footer, trust: s.trust, header: s.header, social: s.social, extra,
        contact: { email: s.store.email, address: s.store.address, hours: s.store.hours },
      }}
      data={{ base, cats, featured: featured.items, best: best.items, reviews, pages }}
      defaultLang={s.store.defaultLang}
    />
  );
}
