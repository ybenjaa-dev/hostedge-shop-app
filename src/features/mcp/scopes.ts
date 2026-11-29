/** API-token scopes and shape checks. Pure. */
export const SCOPES = ["read", "write", "destructive"] as const;
export type Scope = (typeof SCOPES)[number];
export const SCOPE_INFO: Record<Scope, string> = {
  read: "See products, orders, customers, reviews, settings and the Product Lab.",
  write: "Create and edit products, content, order statuses and the Product Lab.",
  destructive: "Delete products, categories, coupons, pages, reviews and lab entries and notes.",
};
export const TOKEN_PREFIX = "hes_";
export const TOKEN_RE = /^hes_[A-Za-z0-9_-]{32,128}$/;

export const parseScopes = (s: string): Scope[] => SCOPES.filter((x) => s.split(",").includes(x));

export function bearerToken(header: string | null): string | null {
  const m = /^Bearer\s+(\S+)$/i.exec(header ?? "");
  return m && TOKEN_RE.test(m[1]!) ? m[1]! : null;
}

export type TokenRow = { revokedAt: number | null; expiresAt: number | null; scopes: string };
export const tokenUsable = (t: TokenRow, now: number) => !t.revokedAt && (!t.expiresAt || t.expiresAt > now) && parseScopes(t.scopes).length > 0;

/** A browser sends Origin; only our own is accepted (DNS-rebinding / cross-site protection). Non-browser agents send none. */
export function originAllowed(origin: string | null, requestUrl: string): boolean {
  if (!origin) return true;
  try { return new URL(origin).host === new URL(requestUrl).host; } catch { return false; }
}
