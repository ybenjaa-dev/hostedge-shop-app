/** The storefront's own name and default logo. Each storefront theme overrides this file; the owner can still change both in Admin → Appearance. */
export const BRAND = {
  name: "Apex Athletics",
  /** Static files under /public/brand. Empty → the header shows the store name as text. */
  logo: "",
  icon: "/brand/apex-icon.svg",
  /** Wrapper class of this storefront's theme (scopes its CSS); lets admin previews look like the real shop. */
  themeClass: "sp",
  /** Which Appearance toggles this storefront's header and footer actually have. */
  header: { utilityBar: false, phone: false, searchCategories: false },
  footer: { categories: true, backToTop: true, layoutExtras: true },
  /** Which homepage blocks this storefront has, so the editor only offers settings that change something. */
  home: { how: true },
};
