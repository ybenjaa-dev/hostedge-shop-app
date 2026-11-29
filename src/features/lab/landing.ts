/** Title, picture and price from a product page's own metadata. Pure. */
export type LandingMeta = { title: string; image: string; price: string };

const decode = (s: string) =>
  s.replace(/&#(\d+);/g, (_m, n: string) => String.fromCodePoint(Math.min(0x10ffff, Number(n))))
    .replace(/&#x([0-9a-f]+);/gi, (_m, n: string) => String.fromCodePoint(Math.min(0x10ffff, parseInt(n, 16))))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ").trim();

export function parseLanding(html: string, baseUrl: string): LandingMeta {
  const meta = new Map<string, string>();
  for (const tag of html.match(/<meta\b[^>]{0,2000}>/gi) ?? []) {
    const key = /\b(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    const value = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    if (key && value && !meta.has(key)) meta.set(key, decode(value[1] ?? value[2] ?? ""));
  }
  const title = meta.get("og:title") || meta.get("twitter:title") || decode(/<title[^>]*>([^<]{0,500})<\/title>/i.exec(html)?.[1] ?? "");
  let image = meta.get("og:image") || meta.get("og:image:secure_url") || meta.get("twitter:image") || "";
  try { image = image ? new URL(image, baseUrl).toString() : ""; } catch { image = ""; }
  if (!/^https:\/\//i.test(image)) image = "";
  const amount = meta.get("product:price:amount") || meta.get("og:price:amount") || meta.get("price") || /"price"\s*:\s*"?(\d+(?:[.,]\d{1,3})?)"?/.exec(html)?.[1] || "";
  const currency = meta.get("product:price:currency") || meta.get("og:price:currency") || meta.get("pricecurrency") || /"priceCurrency"\s*:\s*"([A-Z]{3})"/.exec(html)?.[1] || "";
  return { title: title.slice(0, 300), image: image.slice(0, 1000), price: amount ? `${amount} ${currency}`.trim().slice(0, 40) : "" };
}
