/** The storefront's own name and default logo. Each storefront theme overrides this file; the owner can still change both in Admin → Appearance. */
export const BRAND = {
  name: "Marginalia Books",
  /** Empty → the masthead sets the store name as a serif wordmark. */
  logo: "",
  icon: "/brand/marginalia-icon.svg",
  /** Wrapper class of this storefront's theme (scopes its CSS); lets admin previews look like the real shop. */
  themeClass: "bk",
  /** Which Appearance toggles this storefront's header and footer actually have. */
  header: { utilityBar: false, phone: false, searchCategories: false },
  footer: { categories: true, backToTop: false, layoutExtras: true },
  /** Which homepage blocks this storefront has, so the editor only offers settings that change something. */
  home: { how: true },
};
