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

/** GET with every redirect re-checked, a time limit and a hard size cap. */
export async function fetchPublic(raw: string, maxBytes: number, fetcher: typeof fetch = fetch): Promise<Uint8Array> {
  let url = assertPublicUrl(raw);
  const signal = AbortSignal.timeout(10_000);
  for (let hop = 0; hop <= 3; hop++) {
    const res = await fetcher(url, { redirect: "manual", signal, headers: { Accept: "image/*" } });
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get("location");
      if (!next) throw new FetchBlocked("Broken redirect");
      url = assertPublicUrl(new URL(next, url).toString());
      continue;
    }
    if (!res.ok || !res.body) throw new FetchBlocked(`The download failed (HTTP ${res.status})`);
    if (Number(res.headers.get("content-length") ?? 0) > maxBytes) throw new FetchBlocked("File too large");
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) { await reader.cancel(); throw new FetchBlocked("File too large"); }
      chunks.push(value);
    }
    const out = new Uint8Array(size);
    let at = 0;
    for (const c of chunks) { out.set(c, at); at += c.length; }
    return out;
  }
  throw new FetchBlocked("Too many redirects");
}
