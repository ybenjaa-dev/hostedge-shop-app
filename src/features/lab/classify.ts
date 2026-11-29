/** What did the user paste into the quick-add box? Pure. */
import { describeSearch, looksLikeAdText, parseAdLibraryUrl } from "./ads";

export const QUICK_KINDS = ["ad", "ad_search", "supplier", "competitor", "inspiration", "image", "video", "note"] as const;
export type QuickKind = (typeof QUICK_KINDS)[number];
export const QUICK_LABEL: Record<QuickKind, string> = {
  ad: "Ad (Ad Library)", ad_search: "Ad library search", supplier: "Supplier link", competitor: "Competitor / product page",
  inspiration: "Inspiration link", image: "Picture", video: "Video link", note: "Note",
};
export type Classified = { kind: QuickKind; url: string; label: string };

const SUPPLIER = /(^|\.)(alibaba|aliexpress|1688|dhgate|made-in-china|cjdropshipping|temu|taobao|globalsources)\.(com|us|ru|fr)$/;
const VIDEO_HOST = /(^|\.)(youtube\.com|youtu\.be|tiktok\.com|vimeo\.com|fb\.watch|streamable\.com)$/;
const SOCIAL = /(^|\.)(facebook\.com|instagram\.com|pinterest\.[a-z.]+|snapchat\.com|reddit\.com|x\.com|twitter\.com)$/;

export const domainOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };

export function classify(raw: string): Classified | null {
  const text = raw.trim();
  if (!text) return null;
  const urlOnly = /^https?:\/\/\S+$/i.test(text) ? text : /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+\/\S*$/i.test(text) ? `https://${text}` : "";
  if (!urlOnly) {
    if (looksLikeAdText(text)) return { kind: "ad", url: "", label: "" };
    return { kind: "note", url: "", label: text.split("\n")[0]!.slice(0, 120) };
  }
  let u: URL;
  try { u = new URL(urlOnly); } catch { return { kind: "note", url: "", label: text.slice(0, 120) }; }
  const ad = parseAdLibraryUrl(urlOnly);
  if (ad?.kind === "ad") return { kind: "ad", url: ad.url, label: "" };
  if (ad) return { kind: "ad_search", url: ad.url, label: describeSearch(ad) };
  const host = u.hostname.toLowerCase();
  const url = u.toString();
  if (/\.(jpe?g|png|webp|avif)$/i.test(u.pathname)) return { kind: "image", url, label: u.pathname.split("/").pop()!.slice(0, 160) };
  if (/\.(mp4|webm|mov)$/i.test(u.pathname) || VIDEO_HOST.test(host) || (SOCIAL.test(host) && /\/(reel|reels|videos|watch)(\/|$)/i.test(u.pathname))) return { kind: "video", url, label: "" };
  if (SUPPLIER.test(host)) return { kind: "supplier", url, label: "" };
  if (SOCIAL.test(host)) return { kind: "inspiration", url, label: "" };
  return { kind: "competitor", url, label: "" };
}
