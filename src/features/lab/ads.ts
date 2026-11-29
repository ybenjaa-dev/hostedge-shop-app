/**
 * Meta Ad Library helpers. Pure: nothing here talks to Meta. Records come from the address itself,
 * from text the user copied off the page, from typing, or from an AI agent that browses.
 */

export type AdLibraryUrl =
  | { kind: "ad"; libraryId: string; url: string }
  | { kind: "search"; q: string; country: string; pageId: string; activeStatus: string; url: string };

export function parseAdLibraryUrl(raw: string): AdLibraryUrl | null {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || !/(^|\.)facebook\.com$/.test(u.hostname.toLowerCase()) || !/^\/ads\/(library|archive)(\/|$)/.test(u.pathname)) return null;
  const p = u.searchParams;
  const libraryId = p.get("id") ?? "";
  if (/^\d{5,25}$/.test(libraryId)) return { kind: "ad", libraryId, url: `https://www.facebook.com/ads/library/?id=${libraryId}` };
  const country = p.get("country") ?? "";
  const pageId = p.get("view_all_page_id") ?? "";
  return {
    kind: "search",
    q: (p.get("q") ?? "").slice(0, 200),
    country: /^([A-Z]{2}|ALL)$/.test(country) ? country : "",
    pageId: /^\d{3,25}$/.test(pageId) ? pageId : "",
    activeStatus: (p.get("active_status") ?? "").slice(0, 20),
    url: u.toString().slice(0, 1000),
  };
}

export const describeSearch = (s: Extract<AdLibraryUrl, { kind: "search" }>) =>
  ["Ad library search", s.q && `“${s.q}”`, s.pageId && `page ${s.pageId}`, s.country && (s.country === "ALL" ? "all countries" : s.country)].filter(Boolean).join(" · ").slice(0, 160);

export type ParsedAd = {
  libraryId: string; advertiser: string; status: "active" | "inactive" | "unknown"; startDate: string; endDate: string;
  platforms: string[]; duplicates: number; primaryText: string; headline: string; cta: string; domain: string; warnings: string[];
};

/** Arabic-Indic and Persian digits to ASCII; drop bidi marks and zero-width characters. */
export const normalizeText = (s: string) =>
  s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/[​-‏‪-‮⁦-⁩﻿]/g, "")
    .replace(/ | /g, " ")
    .replace(/\r\n?/g, "\n");

const MONTHS: [RegExp, number][] = [
  [/^(jan|يناير|كانون الثاني)/, 1], [/^(feb|fév|fev|فبراير|شباط)/, 2], [/^(mar|مارس|آذار)/, 3], [/^(apr|avr|أبريل|ابريل|نيسان)/, 4],
  [/^(may|mai$|مايو|ماي|أيار)/, 5], [/^(june?$|juin|يونيو|حزيران)/, 6], [/^(july?$|juil|يوليوز|يوليو|تموز)/, 7], [/^(aug|aoû|aou|غشت|أغسطس|اغسطس|آب)/, 8],
  [/^(sep|شتنبر|سبتمبر|أيلول)/, 9], [/^(oct|أكتوبر|اكتوبر|تشرين الأول)/, 10], [/^(nov|نونبر|نوفمبر|تشرين الثاني)/, 11], [/^(dec|déc|دجنبر|ديسمبر|كانون الأول)/, 12],
];
const monthOf = (word: string) => MONTHS.find(([re]) => re.test(word.toLowerCase()))?.[1] ?? 0;
const iso = (y: number, m: number, d: number) => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return y >= 2015 && y <= 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : "";
};

const DATE_RE = /(\d{4}-\d{2}-\d{2})|(\d{1,2})\/(\d{1,2})\/(\d{4})|(\d{1,2})(?:er)?\s+([\p{L}]+(?: (?:الأول|الثاني))?)\.?[ ,]+(\d{4})|([\p{L}]+)\.?\s+(\d{1,2}),?\s+(\d{4})/gu;

/** Every date in a line, in order, as YYYY-MM-DD. */
export function findDates(line: string): string[] {
  const out: string[] = [];
  for (const m of normalizeText(line).matchAll(DATE_RE)) {
    let d = "";
    if (m[1]) d = iso(Number(m[1].slice(0, 4)), Number(m[1].slice(5, 7)), Number(m[1].slice(8)));
    else if (m[2]) d = iso(Number(m[4]), Number(m[3]), Number(m[2])); // day/month/year, as used in Morocco
    else if (m[5]) d = iso(Number(m[7]), monthOf(m[6]!), Number(m[5]));
    else d = iso(Number(m[10]), monthOf(m[8]!), Number(m[9]));
    if (d) out.push(d);
  }
  return out;
}

const ID_RE = /(?:library id|id (?:dans|de) la biblioth[eè]que|identifiant (?:dans|de) la biblioth[eè]que|معر[ً-ْ]*ف المكتبة)\s*[:：]?\s*(\d{5,25})/i;
const START_RE = /(started running|began running|diffusion (?:lancée|commencée|débutée)|début de (?:la )?diffusion|lancée le|بدأ (?:العرض|عرض|تشغيل)|تاريخ بدء)/i;
const COPIES_RE = /(\d{1,5})\s*(?:ads? (?:use|uses) this creative|publicités? (?:utilisent|utilise) ce|(?:من )?(?:ال)?إعلانات? (?:تستخدم|يستخدم))/i;
const SPONSORED_RE = /^(sponsored|sponsorisée?|commandité|مُ?موّ?َ?ل|مُمَوَّل|برعاية|إعلان مُموَّل)$/i;
const CTAS = [
  "shop now", "order now", "buy now", "learn more", "send message", "send whatsapp message", "whatsapp message", "sign up", "get offer", "contact us", "see menu", "book now", "download", "subscribe",
  "acheter", "acheter maintenant", "commander", "en savoir plus", "envoyer un message", "envoyer un message whatsapp", "s’inscrire", "s'inscrire", "profiter de l’offre", "nous contacter",
  "تسوق الآن", "تسوّق الآن", "اطلب الآن", "الطلب الآن", "معرفة المزيد", "إرسال رسالة", "شراء الآن", "تسجيل",
];
const CHROME_RE = /^(active|actif|inactive?|نشط|غير نشط|platforms?|plateformes?|المنصات|see (ad|summary) details|voir (les détails|le récapitulatif).*|عرض (تفاصيل|ملخص).*|open drop-?down|​|this ad has multiple versions|cette publicité a plusieurs versions|لهذا الإعلان.*|eu transparency|total active time.*|\d+ (ads?|publicités?) .*|see translation)$/i;
const DOMAIN_RE = /^(?:https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?:\/\S*)?$/i;

/** Read the visible text of one Ad Library card. Deterministic; anything not found stays empty. */
export function parseAdText(raw: string): ParsedAd {
  const text = normalizeText(raw).slice(0, 20_000);
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const out: ParsedAd = { libraryId: "", advertiser: "", status: "unknown", startDate: "", endDate: "", platforms: [], duplicates: 1, primaryText: "", headline: "", cta: "", domain: "", warnings: [] };

  out.libraryId = ID_RE.exec(text)?.[1] ?? "";
  if (!out.libraryId) out.warnings.push("No library ID found");
  if ((text.match(new RegExp(ID_RE.source, "gi"))?.length ?? 0) > 1) out.warnings.push("Several ads pasted: only the first one is read");

  if (lines.some((l) => /^(inactive|غير نشط)$/i.test(l))) out.status = "inactive";
  else if (lines.some((l) => /^(active|actif|نشط)$/i.test(l))) out.status = "active";

  const startLine = lines.find((l) => START_RE.test(l));
  const rangeLine = startLine ?? lines.find((l) => findDates(l).length === 2 && /[-–—]/.test(l));
  if (rangeLine) {
    const [a, b] = findDates(rangeLine);
    out.startDate = a ?? "";
    if (b && out.status !== "active") { out.endDate = b; out.status = "inactive"; }
  }
  if (!out.startDate) out.warnings.push("No start date found");
  if (out.status === "unknown" && startLine) out.status = "active";

  const copies = COPIES_RE.exec(text);
  if (copies) out.duplicates = Math.max(1, Number(copies[1]));

  for (const [name, re] of [["facebook", /\bfacebook\b|فيسبوك/i], ["instagram", /\binstagram\b|إنستغرام|انستغرام/i], ["messenger", /\bmessenger\b/i], ["audience network", /audience network/i], ["threads", /\bthreads\b/i]] as const) {
    if (lines.some((l) => l.length < 60 && re.test(l) && /^(platforms?|plateformes?|facebook|instagram|messenger|audience network|threads|فيسبوك|إنستغرام|المنصات|[\s,·•|:])+$/i.test(l))) out.platforms.push(name);
  }

  const sponsored = lines.findIndex((l) => SPONSORED_RE.test(l));
  let body: string[];
  if (sponsored > 0) {
    out.advertiser = lines[sponsored - 1]!.slice(0, 160);
    body = lines.slice(sponsored + 1);
  } else {
    out.warnings.push("No “Sponsored” line, so the advertiser and ad copy could not be separated");
    body = [];
  }
  const stop = body.findIndex((l) => ID_RE.test(l) || START_RE.test(l));
  if (stop >= 0) body = body.slice(0, stop);

  const ctaAt = body.map((l) => CTAS.includes(l.toLowerCase())).lastIndexOf(true);
  if (ctaAt >= 0) { out.cta = body[ctaAt]!; body = body.slice(0, ctaAt); }
  const domainAt = body.findIndex((l) => DOMAIN_RE.test(l) && l === l.toUpperCase());
  if (domainAt >= 0) {
    out.domain = DOMAIN_RE.exec(body[domainAt]!)![1]!.toLowerCase();
    out.headline = (body[domainAt + 1] ?? "").slice(0, 300);
    body = body.slice(0, domainAt);
  } else {
    const link = body.map((l) => /https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/i.exec(l)?.[1]).find(Boolean);
    if (link) out.domain = link.toLowerCase();
  }
  out.primaryText = body.filter((l) => !CHROME_RE.test(l) && !/^\d{1,2}:\d{2}\s*\/\s*\d{1,2}:\d{2}$/.test(l)).join("\n").slice(0, 5000);
  return out;
}

/** Does this look like text copied from the Ad Library rather than an ordinary note? */
export const looksLikeAdText = (s: string) => ID_RE.test(normalizeText(s));

export function daysRunning(ad: { startDate: string | null; endDate: string | null; lastSeen: string | null; status: string }, today: string): number | null {
  if (!ad.startDate) return null;
  const end = ad.endDate || (ad.status === "active" ? today : ad.lastSeen || today);
  const n = Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${ad.startDate}T00:00:00Z`)) / 86_400_000);
  return Number.isFinite(n) ? Math.max(0, n) + 1 : null;
}

export type Strength = { level: 0 | 1 | 2 | 3; label: "Unknown" | "Weak signal" | "Some signal" | "Strong signal"; reason: string };
const LABELS = ["Unknown", "Weak signal", "Some signal", "Strong signal"] as const;

/**
 * A heuristic, not proof of sales: advertisers tend to keep paying for, and copying, ads that work.
 * Points: running 14 / 30 / 60 days = 1 / 2 / 3; 2 / 4 / 10 ads with the same creative = 1 / 2 / 3.
 * 4+ points strong, 2–3 some, otherwise weak. A stopped ad is never more than "some".
 */
export function adStrength(ad: { startDate: string | null; endDate: string | null; lastSeen: string | null; status: string; duplicates: number }, today: string): Strength {
  const days = daysRunning(ad, today);
  if (days === null && ad.duplicates <= 1) return { level: 0, label: "Unknown", reason: "No start date or copies recorded" };
  const d = days ?? 0;
  const points = (d >= 60 ? 3 : d >= 30 ? 2 : d >= 14 ? 1 : 0) + (ad.duplicates >= 10 ? 3 : ad.duplicates >= 4 ? 2 : ad.duplicates >= 2 ? 1 : 0);
  let level: Strength["level"] = points >= 4 ? 3 : points >= 2 ? 2 : 1;
  if (ad.status === "inactive" && level === 3) level = 2;
  const reason = [days === null ? "start date unknown" : `${days} day${days === 1 ? "" : "s"} running`, `${ad.duplicates} ad${ad.duplicates === 1 ? "" : "s"} with this creative`, ad.status === "inactive" ? "stopped" : ""].filter(Boolean).join(", ");
  return { level, label: LABELS[level], reason };
}
