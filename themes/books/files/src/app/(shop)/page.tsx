import { getSettings } from "@/lib/settings";
import { getT } from "@/lib/i18n";
import { listCategories, listProducts, listReviews } from "@/features/catalog/queries";
import { HomeView } from "@/features/catalog/components/home-view";

export default async function Home() {
  const s = await getSettings();
  const { lang, t } = await getT();
  const [cats, featured, best, reviews] = await Promise.all([
    listCategories(),
    listProducts({ featured: true, perPage: 10 }),
    listProducts({ bestsellers: true, perPage: 6 }),
    listReviews({ limit: 6 }),
  ]);
  return <HomeView s={s} lang={lang} t={t} codMode={s.checkout.codMode} data={{ cats, featured: featured.items, best: best.items, reviews }} />;
}
