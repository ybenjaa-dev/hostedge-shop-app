/** The storefront's own name and default logo. Each storefront theme overrides this file; the owner can still change both in Admin → Appearance. */
export const BRAND = {
  name: "Heritage",
  /** Static files under /public/brand. Empty → the header shows the store name as text. */
  logo: "/brand/heritage.svg",
  icon: "/brand/heritage-icon.svg",
  /** Wrapper class of this storefront's theme (scopes its CSS); lets admin previews look like the real shop. */
  themeClass: "",
  /** Which Appearance toggles this storefront's header and footer actually have. */
  header: { utilityBar: true, phone: true, searchCategories: true },
  footer: { categories: true, backToTop: true, layoutExtras: false },
  /** Which homepage blocks this storefront has, so the editor only offers settings that change something. */
  home: { how: true },
};
