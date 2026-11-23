import { requireOwner } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { PageHeader } from "@/features/admin/components/ui";
import { BarChart3, ListChecks, MapPin, MessageSquareText, Share2, ShoppingCart, Smartphone, Store, Tag } from "lucide-react";
import { SettingsNav, type SettingsTabItem } from "@/features/settings/components/tabs";
import { StoreSection, SocialSection, CheckoutSection, AnalyticsSection, StatusesSection, TemplatesSection, EngageSection } from "@/features/settings/components/store-sections";
import { OffersSection } from "@/features/settings/components/offers-section";
import { CitiesSection } from "@/features/settings/components/cities-section";
import { ensureLangs } from "@/lib/languages";
import { one } from "@/features/settings/lib";

export const metadata = { title: "Settings" };
const TABS: SettingsTabItem[] = [
  { id: "store", label: "Store", icon: Store }, { id: "checkout", label: "Checkout", icon: ShoppingCart }, { id: "offers", label: "Offers", icon: Tag }, { id: "cities", label: "Cities", icon: MapPin },
  { id: "social", label: "Social links", short: "Social", icon: Share2 }, { id: "analytics", label: "Analytics & ads", short: "Analytics", icon: BarChart3 }, { id: "statuses", label: "Order statuses", short: "Statuses", icon: ListChecks },
  { id: "templates", label: "Messages", icon: MessageSquareText }, { id: "engage", label: "App, push & SEO", short: "App & SEO", icon: Smartphone },
];

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireOwner();
  const sp = await searchParams;
  const tab = TABS.some((t) => t.id === one(sp.tab)) ? one(sp.tab) : "store";
  const s = await getSettings();
  await ensureLangs();
  return (
    <div>
      <PageHeader title="Settings" sub="Store configuration, checkout and shipping rules." />
      <SettingsNav current={tab} items={TABS} />
      <div className="space-y-5">
        {tab === "store" && <StoreSection s={s} />}
        {tab === "checkout" && <CheckoutSection s={s} />}
        {tab === "offers" && <OffersSection s={s} />}
        {tab === "cities" && <CitiesSection s={s} sp={{ country: one(sp.country), q: one(sp.q), page: one(sp.page) }} />}
        {tab === "social" && <SocialSection s={s} />}
        {tab === "analytics" && <AnalyticsSection s={s} />}
        {tab === "statuses" && <StatusesSection s={s} />}
        {tab === "engage" && <EngageSection s={s} />}
        {tab === "templates" && <TemplatesSection s={s} />}
      </div>
    </div>
  );
}
