import { describe, expect, it, vi } from "vitest";
import { adStrength, daysRunning, findDates, looksLikeAdText, parseAdLibraryUrl, parseAdText } from "@/features/lab/ads";
import { classify } from "@/features/lab/classify";
import { overallScore, parseScorecard } from "@/features/lab/score";
import { inline, parseMarkdown, plain } from "@/features/lab/markdown";
import { parseLanding } from "@/features/lab/landing";
import { adInput, noteInput, scoreInput } from "@/features/lab/schema";
import { compareMarkdown } from "@/features/lab/report";
import { DEFAULT_ECONOMICS } from "@/features/lab/economics";
import { FetchBlocked, fetchPublic } from "@/features/mcp/safe-fetch";
import { fetchLanding } from "@/features/lab/landing-server";
import type { LabFull } from "@/features/lab/server";

vi.mock("server-only", () => ({}));

describe("Ad Library addresses", () => {
  it("reads one ad", () => {
    expect(parseAdLibraryUrl("https://www.facebook.com/ads/library/?id=1234567890123")).toMatchObject({ kind: "ad", libraryId: "1234567890123" });
    expect(parseAdLibraryUrl("https://web.facebook.com/ads/library/?active_status=all&id=99887766")).toMatchObject({ kind: "ad", url: "https://www.facebook.com/ads/library/?id=99887766" });
  });
  it("reads a search", () => {
    expect(parseAdLibraryUrl("https://www.facebook.com/ads/library/?active_status=active&country=MA&q=jouets%20enfant&view_all_page_id=555111")).toMatchObject({ kind: "search", q: "jouets enfant", country: "MA", pageId: "555111", activeStatus: "active" });
  });
  it("refuses other addresses", () => {
    for (const u of ["https://facebook.com.evil.com/ads/library/?id=123456", "https://www.facebook.com/somepage", "nonsense", "javascript:alert(1)"]) expect(parseAdLibraryUrl(u)).toBeNull();
  });
});

const EN = `Active
Library ID: 1029384756
Started running on Nov 3, 2026
Platforms
Facebook · Instagram
4 ads use this creative and text
See ad details
Toy House Maroc
Sponsored
Magnetic blocks for curious kids
Cash on delivery
TOYHOUSE.MA
100 magnetic pieces
Shop Now`;
const FR = `Actif
ID dans la bibliothèque : 2233445566
Début de diffusion le 15 octobre 2026
Plateformes
Voir les détails de la publicité
Jeux Malins
Sponsorisé
Livraison partout au Maroc.
JEUXMALINS.COM
Tableau magique
Acheter`;
const AR = `غير نشط
معرّف المكتبة: ١٢٣٤٥٦٧٨٩
بدأ العرض في ٣ نونبر ٢٠٢٦ - ١٠ نونبر ٢٠٢٦
متجر الأطفال
برعاية
الدفع عند الاستلام
اطلب الآن`;

describe("pasted ad text", () => {
  it("reads English", () => {
    expect(parseAdText(EN)).toMatchObject({ libraryId: "1029384756", status: "active", startDate: "2026-11-03", duplicates: 4, advertiser: "Toy House Maroc", platforms: ["facebook", "instagram"], domain: "toyhouse.ma", headline: "100 magnetic pieces", cta: "Shop Now", primaryText: "Magnetic blocks for curious kids\nCash on delivery", warnings: [] });
  });
  it("reads French", () => {
    expect(parseAdText(FR)).toMatchObject({ libraryId: "2233445566", status: "active", startDate: "2026-10-15", advertiser: "Jeux Malins", domain: "jeuxmalins.com", headline: "Tableau magique", cta: "Acheter", duplicates: 1 });
  });
  it("reads Arabic with Arabic digits and a stopped range", () => {
    expect(parseAdText(AR)).toMatchObject({ libraryId: "123456789", status: "inactive", startDate: "2026-11-03", endDate: "2026-11-10", advertiser: "متجر الأطفال", primaryText: "الدفع عند الاستلام", cta: "اطلب الآن" });
  });
  it("says what it could not find", () => {
    const p = parseAdText("just some words about a toy");
    expect(p.libraryId).toBe("");
    expect(p.warnings.length).toBe(3);
    expect(looksLikeAdText("just some words")).toBe(false);
    expect(looksLikeAdText(FR)).toBe(true);
  });
  it("knows date formats and rejects impossible days", () => {
    expect(findDates("3 Nov 2026")).toEqual(["2026-11-03"]);
    expect(findDates("1er décembre 2026 et 05/01/2026")).toEqual(["2026-12-01", "2026-01-05"]);
    expect(findDates("31 February 2026")).toEqual([]);
  });
});

describe("ad strength", () => {
  const ad = { startDate: "2026-09-01", endDate: null, lastSeen: "2026-11-01", status: "active", duplicates: 5 };
  it("counts days and copies", () => {
    expect(daysRunning(ad, "2026-09-30")).toBe(30);
    expect(adStrength(ad, "2026-11-01").label).toBe("Strong signal");
    expect(adStrength({ ...ad, status: "inactive" }, "2026-11-01").level).toBe(2);
    expect(adStrength({ ...ad, startDate: "2026-10-28", duplicates: 1 }, "2026-11-01").level).toBe(1);
    expect(adStrength({ ...ad, startDate: null, duplicates: 1 }, "2026-11-01").level).toBe(0);
  });
});

describe("quick add", () => {
  it("files links by where they point", () => {
    expect(classify("https://www.facebook.com/ads/library/?id=1234567")?.kind).toBe("ad");
    expect(classify("https://www.facebook.com/ads/library/?q=jouet&country=MA")?.kind).toBe("ad_search");
    expect(classify("https://fr.aliexpress.com/item/1.html")?.kind).toBe("supplier");
    expect(classify("shop.example.ma/products/blocks")).toMatchObject({ kind: "competitor", url: "https://shop.example.ma/products/blocks" });
    expect(classify("https://cdn.example.com/a/photo.JPG?x=1")?.kind).toBe("image");
    expect(classify("https://www.tiktok.com/@x/video/1")?.kind).toBe("video");
    expect(classify("https://www.instagram.com/reel/abc/")?.kind).toBe("video");
    expect(classify(EN)?.kind).toBe("ad");
    expect(classify("supplier says 40 DH per unit")?.kind).toBe("note");
    expect(classify("   ")).toBeNull();
  });
});

describe("scorecard", () => {
  it("weights only what is scored", () => {
    expect(overallScore({})).toEqual({ score: null, scored: 0 });
    expect(overallScore({ demand: { score: 5, reason: "" }, competition: { score: 1, reason: "" } })).toEqual({ score: 3.5, scored: 2 });
  });
  it("drops bad values", () => {
    expect(parseScorecard('{"demand":{"score":9},"margin":{"score":4,"reason":"ok"},"x":{"score":1}}')).toEqual({ margin: { score: 4, reason: "ok" } });
    expect(parseScorecard("nope")).toEqual({});
    expect(scoreInput.safeParse({ itemId: "a", scores: { demand: { score: 6 } } }).success).toBe(false);
    expect(scoreInput.safeParse({ itemId: "a", scores: { demand: { score: 3 }, margin: null } }).success).toBe(true);
  });
});

describe("notes markdown", () => {
  it("never produces HTML and only links http(s)", () => {
    expect(inline("<img src=x onerror=1>")).toEqual([{ t: "text", v: "<img src=x onerror=1>" }]);
    expect(inline("[x](javascript:alert(1))").some((n) => n.t === "link")).toBe(false);
    expect(inline("**big** [site](https://a.ma)")).toEqual([{ t: "bold", v: [{ t: "text", v: "big" }] }, { t: "text", v: " " }, { t: "link", href: "https://a.ma", v: "site" }]);
  });
  it("groups lists and checklists", () => {
    const [h, l, q] = parseMarkdown("## Title\n- [x] done\n- [ ] todo\n\n> quote");
    expect(h).toMatchObject({ t: "h", level: 2 });
    expect(l).toMatchObject({ t: "list", ordered: false, items: [{ checked: true }, { checked: false }] });
    expect(q).toMatchObject({ t: "quote" });
    expect(plain("## A **b** [c](https://d.e)")).toBe("A b c");
  });
});

describe("landing page details", () => {
  const html = `<title>Fallback</title><meta property="og:title" content="Blocks &amp; more"><meta content="/img/a.jpg" property="og:image"><meta property="product:price:amount" content="199"><meta property="product:price:currency" content="MAD">`;
  it("reads open graph tags", () => {
    expect(parseLanding(html, "https://shop.ma/p/1")).toEqual({ title: "Blocks & more", image: "https://shop.ma/img/a.jpg", price: "199 MAD" });
  });
  it("never fetches Meta or private addresses, including after a redirect", async () => {
    const never = vi.fn() as unknown as typeof fetch;
    for (const u of ["https://www.facebook.com/ads/library/?id=1", "https://instagram.com/p/x", "https://127.0.0.1/", "http://shop.ma/", "https://printer.local/"]) await expect(fetchLanding(u, never)).rejects.toBeInstanceOf(FetchBlocked);
    expect(never).not.toHaveBeenCalled();
    const redirect = vi.fn(async () => new Response(null, { status: 302, headers: { location: "https://www.facebook.com/x" } })) as unknown as typeof fetch;
    await expect(fetchLanding("https://shop.ma/p", redirect)).rejects.toBeInstanceOf(FetchBlocked);
    expect(redirect).toHaveBeenCalledTimes(1);
  });
  it("keeps only the start of a big page, and still refuses big files elsewhere", async () => {
    const big = () => vi.fn(async () => new Response(html + "x".repeat(700_000))) as unknown as typeof fetch;
    await expect(fetchLanding("https://shop.ma/p", big())).resolves.toMatchObject({ price: "199 MAD" });
    expect((await fetchPublic("https://shop.ma/p", 100, big(), { truncate: true })).length).toBe(100);
    await expect(fetchPublic("https://shop.ma/p", 100, big())).rejects.toBeInstanceOf(FetchBlocked);
  });
});

describe("input rules", () => {
  it("validates ads and notes", () => {
    expect(adInput.safeParse({ itemId: "a", libraryId: "abc" }).success).toBe(false);
    expect(adInput.safeParse({ itemId: "a", landingUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(adInput.parse({ itemId: "a", duplicates: "3" }).duplicates).toBe(3);
    expect(noteInput.safeParse({ itemId: "a", type: "gossip" }).success).toBe(false);
  });
});

describe("compare markdown", () => {
  const item = (name: string, score: number): LabFull => ({
    id: name, name, niche: "toys", status: "testing", priority: 2, startDate: null, endDate: null, notes: "", checklist: [], economics: { ...DEFAULT_ECONOMICS, sellPrice: 20000, productCost: 5000 }, productId: null,
    createdAt: 0, updatedAt: 0, scorecard: { demand: { score, reason: "a|b" } }, archivedAt: null, linkList: [], assets: [], creativeList: [], results: [], noteList: [], adList: [], product: null,
  });
  it("puts products side by side and escapes pipes", () => {
    const md = compareMarkdown([item("Blocks", 5), item("Slate", 2)], (n) => String(n));
    expect(md).toContain("| Fact | Blocks | Slate |");
    expect(md).toContain("| Demand evidence | 5: a\\|b | 2: a\\|b |");
    expect(md).toContain("not proof of sales");
  });
});
