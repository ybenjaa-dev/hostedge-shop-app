import { describe, expect, it } from "vitest";
import { cookieSlugs, orderPageSlugs } from "@/features/angles/content";
import { footerSettings, headerCss, ownerText } from "@/features/storefront/owner-settings";
import { DEFAULT_SETTINGS } from "@/lib/settings";
import { makeT } from "@/lib/dict";

describe("angle attribution", () => {
  it("prefers the page the order was placed on, then visited angle pages", () => {
    expect(orderPageSlugs("https://s.test/cart", "gift,school")).toEqual(["gift", "school"]);
    expect(orderPageSlugs("https://s.test/p/school", "gift,school")).toEqual(["school", "gift"]);
    expect(cookieSlugs("a%20b,%E0%A4%A,ok")).toEqual(["ok"]);
    expect(cookieSlugs(undefined)).toEqual([]);
  });
});

describe("owner appearance choices on themes", () => {
  const s = DEFAULT_SETTINGS;
  it("overrides headings only when the owner wrote one", () => {
    const custom = { ...s, home: { ...s.home, titles: { featured: { fr: "Nos choix" } }, how: { ...s.home.how, steps: [{ title: { fr: "Un" }, text: {} }] } } };
    const t = ownerText(makeT("fr"), custom, "fr");
    expect(t("home.featured")).toBe("Nos choix");
    expect(t("how.s1")).toBe("Un");
    expect(t("how.s1d")).toBe(makeT("fr")("how.s1d"));
    expect(t("home.bestsellers")).toBe(makeT("fr")("home.bestsellers"));
  });
  it("hides footer and header parts that are switched off", () => {
    const off = { ...s, store: { ...s.store, email: "a@b.test" }, social: { ...s.social, instagram: "https://i.test" }, footer: { ...s.footer, showContact: false, showSocial: false } };
    expect(footerSettings(off).store.email).toBe("");
    expect(footerSettings(off).social.instagram).toBe("");
    expect(headerCss(s.header)).toBe("");
    expect(headerCss({ ...s.header, track: false })).toContain("/track");
  });
});
