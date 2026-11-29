import "server-only";
import { assertPublicUrl, fetchPublic, FetchBlocked } from "@/features/mcp/safe-fetch";
import { parseLanding, type LandingMeta } from "./landing";

/** Meta's own sites are never fetched: their terms forbid automated collection. */
export const isMetaHost = (host: string) => /(^|\.)(facebook\.com|fb\.com|fb\.watch|instagram\.com|meta\.com|threads\.net|whatsapp\.com|messenger\.com)$/i.test(host);

/** Read title, picture and price from the advertiser's own product page (https, public hosts, size and time limits). */
export async function fetchLanding(url: string, fetcher: typeof fetch = fetch): Promise<LandingMeta> {
  const at = assertPublicUrl(url);
  if (isMetaHost(at.hostname)) throw new FetchBlocked("Facebook and Instagram pages are not fetched. Paste the ad text instead.");
  const bytes = await fetchPublic(url, 600_000, fetcher, { accept: "text/html,application/xhtml+xml", truncate: true, allow: (u) => !isMetaHost(u.hostname) });
  const meta = parseLanding(new TextDecoder().decode(bytes), url);
  if (!meta.title && !meta.image && !meta.price) throw new FetchBlocked("The page has no title, picture or price to read");
  return meta;
}
