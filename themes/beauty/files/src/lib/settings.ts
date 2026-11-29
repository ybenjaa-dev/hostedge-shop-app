import { cache } from "react";
import { headers } from "next/headers";
import { getEnv } from "@/lib/env";
import { BRAND } from "@/lib/brand";
import { currentActor } from "@/lib/actor";
import { getDb, schema } from "@/db";
import { ensureSchema } from "@/db/ensure-schema";
import type { I18n, Lang } from "@/lib/i18n-core";
import { sql } from "drizzle-orm";
import type { OrderStatus, StatusDef } from "@/lib/order-status";
import type { OfferTemplate } from "@/lib/offer-templates";

export type HeroSlide = { image: string; title: I18n; sub: I18n; cta: I18n; href: string; cta2?: I18n; href2?: string };
export type HomeSection = { id: "hero" | "categories" | "featured" | "bestsellers" | "banner" | "reviews" | "trust"; visible: boolean };
export type TitledSection = "categories" | "featured" | "bestsellers" | "reviews";
export type HowStep = { title: I18n; text: I18n };
export type FooterLink = { label: I18n; href: string };
export type TrustBadge = { icon: "cod" | "returns" | "delivery" | "secure" | "support" | "quality"; title: I18n; text: I18n };

export type Settings = {
  setupDone: boolean;
  store: {
    name: string;
    tagline: I18n;
    country: string;
    currency: string;
    defaultLang: Lang;
    langs: Lang[];
    phones: string[];
    whatsapp: string;
    email: string;
    address: I18n;
    hours: I18n;
    countries: string[];
    taxRateBp: number;
    taxInclusive: boolean;
  };
  social: { instagram: string; facebook: string; tiktok: string; snapchat: string; youtube: string; x: string; whatsappChannel: string };
  branding: {
    logo: string;
    favicon: string;
    primary: string;
    secondary: string;
    accent: string;
    buttonStyle: "rounded" | "pill" | "square";
    fontLatin: string;
    fontArabic: string;
  };
  checkout: {
    codMode: boolean;
    codFee: number;
    freeShippingThreshold: number;
    defaultShippingFee: number;
    /** inline = opens under the product when the customer taps Order · inline-open = the form is always visible on the page · popup · page */
    formPlacement: "inline" | "inline-open" | "popup" | "page";
    confirmationStep: boolean;
    duplicateWindowMin: number;
    ratePerHourPerIp: number;
    ratePerDayPerPhone: number;
    bundlesInForm: boolean;
    reviewsAutoApprove: boolean;
  };
  /** Default layout of the quantity-offer cards; a product can override it. */
  /** Engagement features. */
  engage: {
    pwa: boolean;           // installable app + offline pages
    visitors: boolean;      // anonymous visitor registry (after the visitor accepts the notice)
    push: boolean;          // Web Push opt-in and sending
    pushDelaySec: number;   // wait this long on the site before offering notifications
    vapidPublic: string;    // public VAPID key (the private one is stored encrypted)
    vapidSubject: string;   // mailto: / https: contact for push services
    langUrls: boolean;      // /ar /fr /en URLs + hreflang + a sitemap per language
  };
  offers: {
    template: OfferTemplate;
    /** One-click add-on offered right after the order is placed (before the thank-you page). */
    upsell: { enabled: boolean; discountPct: number; windowMin: number };
  };
  announcement: { enabled: boolean; text: I18n; href: string };
  hero: { slides: HeroSlide[] };
  home: {
    sections: HomeSection[];
    banner: { image: string; title: I18n; sub: I18n; href: string };
    /** Custom section headings; an empty entry falls back to the built-in wording. */
    titles: Partial<Record<TitledSection, I18n>>;
    /** "How it works" block. Empty steps fall back to the built-in wording. */
    how: { visible: boolean; title: I18n; steps: HowStep[] };
  };
  header: { utilityBar: boolean; phone: boolean; track: boolean; categoryNav: boolean; searchCategories: boolean };
  trust: TrustBadge[];
  footer: {
    text: I18n;
    showCategories: boolean; showPages: boolean; showContact: boolean; showSocial: boolean; showBackToTop: boolean;
    categoriesTitle: I18n; pagesTitle: I18n; contactTitle: I18n;
    links: FooterLink[];
    copyright: I18n;
  };
  analytics: {
    metaPixel: string; tiktokPixel: string; ga: string; snapPixel: string;
    /** Server-side (Conversions API) behaviour. The access tokens themselves are stored encrypted, never here. */
    capi: { purchaseWhen: "placed" | "confirmed" | "delivered"; statusEvents: boolean; metaTestCode: string; tiktokTestCode: string };
  };
  statuses: Partial<Record<OrderStatus, Partial<StatusDef>>>;
  templates: { confirm: I18n; shipped: I18n; delivered: I18n; followup: I18n };
  /** Search-result and link-preview text. Empty = fall back to store name / tagline. */
  seo: { title: I18n; description: I18n; ogImage: string };
};

export const DEFAULT_SETTINGS: Settings = {
  setupDone: false,
  store: {
    name: BRAND.name,
    tagline: { en: "Clean, effective beauty — pay when it arrives.", fr: "Une beauté saine et efficace — payez à la livraison.", ar: "جمال نقي وفعّال — ادفعي عند الاستلام." },
    country: "MA",
    currency: "MAD",
    defaultLang: "fr",
    langs: ["ar", "fr", "en"],
    phones: [],
    whatsapp: "",
    email: "",
    address: {},
    hours: {},
    countries: ["MA"],
    taxRateBp: 0,
    taxInclusive: true,
  },
  social: { instagram: "", facebook: "", tiktok: "", snapchat: "", youtube: "", x: "", whatsappChannel: "" },
  branding: {
    logo: BRAND.logo,
    favicon: BRAND.icon,
    primary: "#7a2e46",
    secondary: "#3a1f28",
    accent: "#c98f78",
    buttonStyle: "pill",
    fontLatin: "DM Sans",
    fontArabic: "Tajawal",
  },
  checkout: {
    codMode: true,
    codFee: 0,
    freeShippingThreshold: 0,
    defaultShippingFee: 3000,
    formPlacement: "inline",
    confirmationStep: true,
    duplicateWindowMin: 30,
    ratePerHourPerIp: 8,
    ratePerDayPerPhone: 5,
    bundlesInForm: true,
    reviewsAutoApprove: false,
  },
  announcement: { enabled: true, text: { en: "Free delivery · Pay when you receive", fr: "Livraison rapide · Paiement à la livraison", ar: "الدفع عند الاستلام · توصيل سريع" }, href: "" },
  engage: { pwa: true, visitors: true, push: true, pushDelaySec: 25, vapidPublic: "", vapidSubject: "", langUrls: true },
  offers: { template: "list", upsell: { enabled: true, discountPct: 10, windowMin: 30 } },
  hero: { slides: [] },
  home: {
    sections: [
      { id: "hero", visible: true },
      { id: "trust", visible: true },
      { id: "categories", visible: true },
      { id: "featured", visible: true },
      { id: "banner", visible: false },
      { id: "bestsellers", visible: true },
      { id: "reviews", visible: true },
    ],
    banner: { image: "", title: {}, sub: {}, href: "" },
    titles: {},
    how: { visible: true, title: {}, steps: [] },
  },
  header: { utilityBar: true, phone: true, track: true, categoryNav: true, searchCategories: true },
  trust: [
    { icon: "quality", title: { en: "Carefully selected", fr: "Sélection rigoureuse", ar: "اختيار دقيق" }, text: { en: "Formulas we would use ourselves", fr: "Des formules que nous utiliserions nous-mêmes", ar: "تركيبات نستخدمها بأنفسنا" } },
    { icon: "cod", title: { en: "Pay on delivery", fr: "Paiement à la livraison", ar: "الدفع عند الاستلام" }, text: { en: "Open your parcel, then pay the courier", fr: "Ouvrez votre colis puis payez le livreur", ar: "افتحي طردك ثم ادفعي للمندوب" } },
    { icon: "returns", title: { en: "Easy returns", fr: "Retours faciles", ar: "إرجاع سهل" }, text: { en: "Not the right shade? We'll swap it", fr: "Pas la bonne teinte ? On l'échange", ar: "اللون غير مناسب؟ نبدّله لك" } },
  ],
  footer: {
    text: {}, showCategories: true, showPages: true, showContact: true, showSocial: true, showBackToTop: true,
    categoriesTitle: {}, pagesTitle: {}, contactTitle: {}, links: [], copyright: {},
  },
  analytics: { metaPixel: "", tiktokPixel: "", ga: "", snapPixel: "", capi: { purchaseWhen: "placed", statusEvents: false, metaTestCode: "", tiktokTestCode: "" } },
  statuses: {},
  templates: {
    confirm: {
      en: "Hello {name}, this is {store}. Please confirm your order {order} ({total}). Reply YES to confirm.",
      fr: "Bonjour {name}, ici {store}. Merci de confirmer votre commande {order} ({total}). Répondez OUI pour confirmer.",
      ar: "مرحباً {name}، معكم {store}. نرجو تأكيد طلبكم رقم {order} بقيمة {total}. أجب بنعم للتأكيد.",
    },
    shipped: {
      en: "Hi {name}, your order {order} is on its way. Tracking: {tracking}",
      fr: "Bonjour {name}, votre commande {order} est expédiée. Suivi : {tracking}",
      ar: "مرحباً {name}، تم شحن طلبكم {order}. رقم التتبع: {tracking}",
    },
    delivered: {
      en: "Thank you {name}! Order {order} was delivered. We hope you love it.",
      fr: "Merci {name} ! Votre commande {order} a été livrée.",
      ar: "شكراً {name}! تم تسليم طلبكم {order}.",
    },
    followup: {
      en: "Hi {name}, we noticed you started an order at {store}. Need help finishing it?",
      fr: "Bonjour {name}, vous avez commencé une commande chez {store}. Besoin d'aide ?",
      ar: "مرحباً {name}، لاحظنا أنك بدأت طلباً لدى {store}. هل تحتاج مساعدة لإكماله؟",
    },
  },
  seo: { title: {}, description: {}, ogImage: "" },
};

function merge<T>(base: T, over: unknown): T {
  if (over === undefined || over === null) return base;
  if (Array.isArray(base) || typeof base !== "object" || base === null) return over as T;
  if (typeof over !== "object" || Array.isArray(over)) return over as T;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(over as Record<string, unknown>)) {
    out[k] = k in out ? merge(out[k], v) : v;
  }
  return out as T;
}

const TTL_MS = 20_000;
let rowsCache: { at: number; rows: Map<string, string> } | null = null;

/** Admin requests always read fresh (they edit these values); everything else may use the short-lived isolate copy. */
async function isAdminRequest(): Promise<boolean> {
  if (currentActor()) return true;
  try { return ((await headers()).get("x-seo-path") ?? "").startsWith("/admin"); } catch { return false; }
}

/**
 * Every settings row in one query, kept in memory for a few seconds per Worker isolate (same for all visitors).
 * Writers below update it in place, so changes show instantly in the isolate that saved them and within TTL elsewhere.
 */
export async function loadSettingRows(): Promise<Map<string, string>> {
  if (rowsCache && Date.now() - rowsCache.at < TTL_MS && !(await isAdminRequest())) return rowsCache.rows;
  await ensureSchema();
  const res = await getEnv().DB.prepare("SELECT key, value FROM settings").all<{ key: string; value: string }>();
  const rows = new Map((res.results ?? []).map((r) => [r.key, r.value]));
  if (rows.get("setupDone") === "true") rowsCache = { at: Date.now(), rows }; // never cache a half-installed site
  return rows;
}
const remember = (key: string, value: string) => { if (rowsCache) { rowsCache.rows.set(key, value); rowsCache.at = Date.now(); } };

/** All settings, merged over defaults. Cached per request and briefly per isolate. */
export const getSettings = cache(async (): Promise<Settings> => {
  const rows = await loadSettingRows();
  let s = DEFAULT_SETTINGS;
  for (const [key, value] of rows) {
    if (!(key in DEFAULT_SETTINGS)) continue;
    try {
      s = { ...s, [key]: merge((s as Record<string, unknown>)[key], JSON.parse(value)) };
    } catch {}
  }
  return s;
});

export async function saveSettings<K extends keyof Settings>(key: K, value: Settings[K]) {
  await ensureSchema();
  const json = JSON.stringify(value);
  await getDb()
    .insert(schema.settings)
    .values({ key, value: json })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: json } });
  remember(key, json);
}

export async function getRaw(key: string): Promise<string | null> {
  await ensureSchema();
  const r = await getDb().select().from(schema.settings).where(sql`${schema.settings.key} = ${key}`).get();
  return r?.value ?? null;
}
export async function setRaw(key: string, value: string) {
  await getDb().insert(schema.settings).values({ key, value }).onConflictDoUpdate({ target: schema.settings.key, set: { value } });
  remember(key, value);
}
