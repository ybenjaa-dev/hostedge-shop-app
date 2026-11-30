/** Downloading a picture an agent points at, without letting it reach anything private (SSRF). */
export class FetchBlocked extends Error {}

const BLOCKED_SUFFIX = /(^|\.)(localhost|local|localdomain|internal|intranet|lan|home|corp|arpa|test|invalid|onion)$/;

/** https on the default port, to a public-looking DNS name. IP literals of any form are refused. */
export function assertPublicUrl(raw: string): URL {
  let u: URL;
  try { u = new URL(raw); } catch { throw new FetchBlocked("Not a valid address"); }
  if (u.protocol !== "https:") throw new FetchBlocked("Only https addresses are allowed");
  if (u.username || u.password) throw new FetchBlocked("Addresses with credentials are not allowed");
  if (u.port && u.port !== "443") throw new FetchBlocked("Only the default https port is allowed");
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  // the URL parser turns decimal / hex / short IPv4 forms into dotted quads, so one pattern covers them
  if (host.startsWith("[") || /^\d+\.\d+\.\d+\.\d+$/.test(host)) throw new FetchBlocked("IP addresses are not allowed; use a domain name");
  if (!host.includes(".") || BLOCKED_SUFFIX.test(host)) throw new FetchBlocked("Private or local host names are not allowed");
  return u;
}

const V4_BLOCKED: [string, number][] = [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3]];
const v4 = (ip: string) => ip.split(".").reduce((n, p) => n * 256 + Number(p), 0);

/** Only globally routable addresses: private, loopback, link-local, test and multicast ranges are refused. */
export function isPublicIp(ip: string): boolean {
  if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) return !V4_BLOCKED.some(([base, bits]) => Math.floor(v4(ip) / 2 ** (32 - bits)) === Math.floor(v4(base) / 2 ** (32 - bits)));
  // IPv6: global unicast (2000::/3) only, without documentation, Teredo and 6to4 (which can wrap a private IPv4)
  return /^[23][0-9a-f]{3}:/i.test(ip) && !/^(2001:0?db8:|2001:0{0,4}:|2002:)/i.test(ip);
}

export type Resolver = (host: string) => Promise<string[]>;

/** A and AAAA answers over DNS-over-HTTPS (Workers have no resolver API). */
export const dohResolve: Resolver = async (host) => {
  const answers = await Promise.all((["A", "AAAA"] as const).map(async (type) => {
    const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`, { headers: { Accept: "application/dns-json" }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new FetchBlocked("Could not check the address");
    const body = (await res.json()) as { Answer?: { type: number; data: string }[] };
    return (body.Answer ?? []).filter((a) => a.type === 1 || a.type === 28).map((a) => a.data);
  }));
  return answers.flat();
};

export type PublicFetch = { /** Looks up a host name; every answer must be public. */ resolve?: Resolver; accept?: string; /** Keep the first maxBytes instead of refusing a bigger body. */ truncate?: boolean; /** Extra rule applied to the address and to every redirect. */ allow?: (u: URL) => boolean };

/** GET with every redirect re-checked, a time limit and a hard size cap. */
export async function fetchPublic(raw: string, maxBytes: number, fetcher: typeof fetch = fetch, opts: PublicFetch = {}): Promise<Uint8Array> {
  const check = (v: string) => {
    const u = assertPublicUrl(v);
    if (opts.allow && !opts.allow(u)) throw new FetchBlocked("This site is not fetched by the store");
    return u;
  };
  // The name is checked, but fetch() resolves it again (the IP cannot be pinned); on Workers `global_fetch_strictly_public` also keeps requests off private networks.
  const resolve = opts.resolve ?? (fetcher === globalThis.fetch ? dohResolve : null);
  const checkDns = async (u: URL) => {
    if (!resolve) return;
    const ips = await resolve(u.hostname.replace(/\.$/, ""));
    if (!ips.length || !ips.every(isPublicIp)) throw new FetchBlocked("That name does not point to a public address");
  };
  let url = check(raw);
  const signal = AbortSignal.timeout(10_000);
  for (let hop = 0; hop <= 3; hop++) {
    await checkDns(url);
    const res = await fetcher(url, { redirect: "manual", signal, headers: { Accept: opts.accept ?? "image/*" } });
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get("location");
      if (!next) throw new FetchBlocked("Broken redirect");
      url = check(new URL(next, url).toString());
      continue;
    }
    if (!res.ok || !res.body) throw new FetchBlocked(`The download failed (HTTP ${res.status})`);
    if (!opts.truncate && Number(res.headers.get("content-length") ?? 0) > maxBytes) throw new FetchBlocked("File too large");
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) {
        await reader.cancel();
        if (!opts.truncate) throw new FetchBlocked("File too large");
        chunks.push(value.subarray(0, value.length - (size - maxBytes)));
        size = maxBytes;
        break;
      }
      chunks.push(value);
    }
    const out = new Uint8Array(size);
    let at = 0;
    for (const c of chunks) { out.set(c, at); at += c.length; }
    return out;
  }
  throw new FetchBlocked("Too many redirects");
}
