import "server-only";
import { getEnv } from "@/lib/env";
import { ensureSchema } from "@/db/ensure-schema";
import { newId } from "@/lib/id";
import { getSettings } from "@/lib/settings";
import { toMinor } from "@/lib/money";
import { deleteFile } from "@/lib/storage";
import { DEFAULT_CHECKLIST, type LabStatus, type NoteType } from "./constants";
import { parseEconomics, type Economics, type ResultRow } from "./economics";
import { adStrength, daysRunning, type Strength } from "./ads";
import { overallScore, parseScorecard, type Scorecard } from "./score";
import type { z } from "zod";
import type { adInput, assetInput, checklistInput, creativeInput, ItemInput, linkInput, noteAppendInput, noteInput, removeInput, resultInput, scoreInput } from "./schema";

export type ChecklistEntry = { text: string; done: boolean };
export type LabItem = {
  id: string; name: string; niche: string; status: LabStatus; priority: number; startDate: string | null; endDate: string | null;
  notes: string; checklist: ChecklistEntry[]; economics: Economics; productId: string | null; createdAt: number; updatedAt: number;
  scorecard: Scorecard; archivedAt: number | null;
};
export type LabListItem = LabItem & {
  cover: string | null; adImage: string; totals: ResultRow; creatives: number; links: number; ads: number; noteCount: number;
  score: number | null; strength: Strength;
};
export type LabLink = { id: string; type: string; url: string; label: string };
export type LabAsset = { id: string; kind: "image" | "video" | "video_url"; ref: string; name: string };
export type LabCreative = { id: string; hook: string; primaryText: string; headline: string; cta: string; language: string; platform: string; status: string };
export type LabResult = ResultRow & { id: string; date: string; note: string };
export type LabNote = { id: string; itemId: string; type: NoteType; title: string; body: string; tags: string[]; pinned: boolean; author: string; authorKind: "user" | "ai"; createdAt: number; updatedAt: number };
export type LabAd = {
  id: string; itemId: string; libraryId: string; url: string; advertiser: string; pageId: string; status: "active" | "inactive" | "unknown"; startDate: string | null; endDate: string | null; lastSeen: string | null;
  platforms: string[]; countries: string[]; duplicates: number; primaryText: string; headline: string; cta: string; landingUrl: string; mediaUrl: string; landingTitle: string; landingImage: string; landingPrice: string; notes: string;
  createdAt: number; updatedAt: number; days: number | null; strength: Strength;
};
export type LabFull = LabItem & { linkList: LabLink[]; assets: LabAsset[]; creativeList: LabCreative[]; results: LabResult[]; noteList: LabNote[]; adList: LabAd[]; product: { id: string; name: string; status: string } | null };

type Row = { id: string; name: string; niche: string; status: LabStatus; priority: number; start_date: string | null; end_date: string | null; notes: string; checklist: string; economics: string; product_id: string | null; created_at: number; updated_at: number; scorecard: string; archived_at: number | null };

const strings = (raw: string): string[] => { try { const v: unknown = JSON.parse(raw); return Array.isArray(v) ? v.map(String) : []; } catch { return []; } };
const today = () => new Date().toISOString().slice(0, 10);

const NOTE_COLS = "id, item_id AS itemId, type, title, body, tags, pinned, author, author_kind AS authorKind, created_at AS createdAt, updated_at AS updatedAt";
type NoteRow = Omit<LabNote, "tags" | "pinned"> & { tags: string; pinned: number };
const toNote = (r: NoteRow): LabNote => ({ ...r, tags: strings(r.tags), pinned: !!r.pinned });

const AD_COLS = "id, item_id AS itemId, library_id AS libraryId, url, advertiser, page_id AS pageId, status, start_date AS startDate, end_date AS endDate, last_seen AS lastSeen, platforms, countries, duplicates, primary_text AS primaryText, headline, cta, landing_url AS landingUrl, media_url AS mediaUrl, landing_title AS landingTitle, landing_image AS landingImage, landing_price AS landingPrice, notes, created_at AS createdAt, updated_at AS updatedAt";
type AdRow = Omit<LabAd, "platforms" | "countries" | "days" | "strength"> & { platforms: string; countries: string };
const toAd = (r: AdRow): LabAd => ({ ...r, platforms: strings(r.platforms), countries: strings(r.countries), days: daysRunning(r, today()), strength: adStrength(r, today()) });

function parseChecklist(raw: string): ChecklistEntry[] {
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.flatMap((x: unknown) => (x && typeof x === "object" && "text" in x ? [{ text: String(x.text), done: "done" in x && !!x.done }] : [])) : [];
  } catch { return []; }
}
const toItem = (r: Row): LabItem => ({
  id: r.id, name: r.name, niche: r.niche, status: r.status, priority: r.priority, startDate: r.start_date, endDate: r.end_date, notes: r.notes,
  checklist: parseChecklist(r.checklist), economics: parseEconomics(r.economics), productId: r.product_id, createdAt: r.created_at, updatedAt: r.updated_at,
  scorecard: parseScorecard(r.scorecard), archivedAt: r.archived_at,
});
const db = () => getEnv().DB;

export type LabFilters = { q?: string; status?: string; priority?: number; sort?: string; niche?: string; hasAds?: boolean; minScore?: number; archived?: boolean };

const SEARCH_SQL = `(i.name LIKE ? OR i.niche LIKE ? OR i.notes LIKE ?
  OR EXISTS (SELECT 1 FROM lab_notes n WHERE n.item_id = i.id AND (n.title LIKE ? OR n.body LIKE ? OR n.tags LIKE ?))
  OR EXISTS (SELECT 1 FROM lab_ads d WHERE d.item_id = i.id AND (d.advertiser LIKE ? OR d.primary_text LIKE ? OR d.headline LIKE ? OR d.library_id LIKE ?))
  OR EXISTS (SELECT 1 FROM lab_links l WHERE l.item_id = i.id AND (l.url LIKE ? OR l.label LIKE ?))
  OR EXISTS (SELECT 1 FROM lab_creatives c WHERE c.item_id = i.id AND (c.hook LIKE ? OR c.primary_text LIKE ?)))`;
const SEARCH_BINDS = SEARCH_SQL.split("?").length - 1;
const likeOf = (q: string) => `%${q.trim().slice(0, 80).replace(/[%_]/g, "")}%`;

export async function listLabItems(f: LabFilters = {}): Promise<LabListItem[]> {
  await ensureSchema();
  const w: string[] = [], a: unknown[] = [];
  if (f.q?.trim()) { const like = likeOf(f.q); w.push(SEARCH_SQL); for (let k = 0; k < SEARCH_BINDS; k++) a.push(like); }
  if (f.status) { w.push("i.status = ?"); a.push(f.status); }
  if (f.priority) { w.push("i.priority = ?"); a.push(f.priority); }
  if (f.niche) { w.push("i.niche = ?"); a.push(f.niche); }
  if (f.hasAds) w.push("EXISTS (SELECT 1 FROM lab_ads d WHERE d.item_id = i.id)");
  w.push(f.archived ? "i.archived_at IS NOT NULL" : "i.archived_at IS NULL");
  const order = f.sort === "name" ? "i.name COLLATE NOCASE" : f.sort === "priority" ? "i.priority, i.updated_at DESC" : f.sort === "start" ? "i.start_date IS NULL, i.start_date" : "i.updated_at DESC";
  const [rows, ads] = await db().batch([
    db().prepare(`SELECT i.*,
      (SELECT ref FROM lab_assets a WHERE a.item_id = i.id AND a.kind = 'image' ORDER BY a.created_at LIMIT 1) AS cover,
      (SELECT COUNT(*) FROM lab_creatives c WHERE c.item_id = i.id) AS n_creatives,
      (SELECT COUNT(*) FROM lab_links l WHERE l.item_id = i.id) AS n_links,
      (SELECT COUNT(*) FROM lab_notes n WHERE n.item_id = i.id) AS n_notes,
      t.spend, t.leads, t.confirmed, t.delivered, t.returned, t.revenue
    FROM lab_items i LEFT JOIN (SELECT item_id, SUM(spend) AS spend, SUM(leads) AS leads, SUM(confirmed) AS confirmed, SUM(delivered) AS delivered, SUM(returned) AS returned, SUM(revenue) AS revenue FROM lab_results GROUP BY item_id) t ON t.item_id = i.id
    ${w.length ? `WHERE ${w.join(" AND ")}` : ""} ORDER BY ${order} LIMIT 500`).bind(...a),
    db().prepare("SELECT item_id AS itemId, status, start_date AS startDate, end_date AS endDate, last_seen AS lastSeen, duplicates, media_url AS mediaUrl, landing_image AS landingImage FROM lab_ads"),
  ]);
  type AdLite = { itemId: string; status: string; startDate: string | null; endDate: string | null; lastSeen: string | null; duplicates: number; mediaUrl: string; landingImage: string };
  const byItem = new Map<string, AdLite[]>();
  for (const d of ads!.results as AdLite[]) byItem.set(d.itemId, [...(byItem.get(d.itemId) ?? []), d]);
  const now = today();
  const out = (rows!.results as (Row & { cover: string | null; n_creatives: number; n_links: number; n_notes: number } & { [K in keyof ResultRow]: number | null })[]).map((x): LabListItem => {
    const item = toItem(x), list = byItem.get(x.id) ?? [];
    const strength = list.map((d) => adStrength(d, now)).sort((p, q) => q.level - p.level)[0] ?? adStrength({ startDate: null, endDate: null, lastSeen: null, status: "unknown", duplicates: 1 }, now);
    return {
      ...item, cover: x.cover, adImage: list.map((d) => (IMAGE_URL.test(d.mediaUrl) ? d.mediaUrl : d.landingImage)).find(Boolean) ?? "",
      creatives: x.n_creatives, links: x.n_links, ads: list.length, noteCount: x.n_notes, score: overallScore(item.scorecard).score, strength,
      totals: { spend: x.spend ?? 0, leads: x.leads ?? 0, confirmed: x.confirmed ?? 0, delivered: x.delivered ?? 0, returned: x.returned ?? 0, revenue: x.revenue ?? 0 },
    };
  });
  const scored = f.minScore ? out.filter((i) => (i.score ?? 0) >= f.minScore!) : out;
  return f.sort === "score" ? [...scored].sort((p, q) => (q.score ?? -1) - (p.score ?? -1)) : scored;
}

export async function getLabItem(itemId: string): Promise<LabFull | null> {
  await ensureSchema();
  const d = db();
  const row = await d.prepare("SELECT * FROM lab_items WHERE id = ?").bind(itemId).first<Row>();
  if (!row) return null;
  const [links, assets, creatives, results, product, notes, ads] = await d.batch([
    d.prepare("SELECT id, type, url, label FROM lab_links WHERE item_id = ? ORDER BY created_at").bind(itemId),
    d.prepare("SELECT id, kind, ref, name FROM lab_assets WHERE item_id = ? ORDER BY created_at").bind(itemId),
    d.prepare("SELECT id, hook, primary_text AS primaryText, headline, cta, language, platform, status FROM lab_creatives WHERE item_id = ? ORDER BY created_at DESC").bind(itemId),
    d.prepare("SELECT id, date, spend, leads, confirmed, delivered, returned, revenue, note FROM lab_results WHERE item_id = ? ORDER BY date DESC, created_at DESC").bind(itemId),
    d.prepare("SELECT id, name, status FROM products WHERE id = ?").bind(row.product_id ?? ""),
    d.prepare(`SELECT ${NOTE_COLS} FROM lab_notes WHERE item_id = ? ORDER BY pinned DESC, updated_at DESC`).bind(itemId),
    d.prepare(`SELECT ${AD_COLS} FROM lab_ads WHERE item_id = ? ORDER BY created_at DESC`).bind(itemId),
  ]);
  const p = (product!.results as { id: string; name: string; status: string }[])[0] ?? null;
  return {
    ...toItem(row),
    linkList: links!.results as LabLink[], assets: assets!.results as LabAsset[], creativeList: creatives!.results as LabCreative[], results: results!.results as LabResult[],
    noteList: (notes!.results as NoteRow[]).map(toNote),
    adList: (ads!.results as AdRow[]).map(toAd).sort((x, y) => y.strength.level - x.strength.level || (y.days ?? -1) - (x.days ?? -1)),
    product: p,
  };
}

export type FoundNote = LabNote & { itemName: string };
/** Notes across the whole lab, newest first (pinned on top). */
export async function searchLabNotes(f: { q?: string; type?: string; itemId?: string; limit?: number } = {}): Promise<FoundNote[]> {
  await ensureSchema();
  const w = ["i.archived_at IS NULL"], a: unknown[] = [];
  if (f.q?.trim()) { const like = likeOf(f.q); w.push("(n.title LIKE ? OR n.body LIKE ? OR n.tags LIKE ? OR i.name LIKE ?)"); a.push(like, like, like, like); }
  if (f.type) { w.push("n.type = ?"); a.push(f.type); }
  if (f.itemId) { w.push("n.item_id = ?"); a.push(f.itemId); }
  const cols = NOTE_COLS.split(", ").map((c) => `n.${c}`).join(", ");
  const r = await db().prepare(`SELECT ${cols}, i.name AS itemName FROM lab_notes n JOIN lab_items i ON i.id = n.item_id WHERE ${w.join(" AND ")} ORDER BY n.pinned DESC, n.updated_at DESC LIMIT ?`)
    .bind(...a, Math.min(f.limit ?? 100, 200)).all<NoteRow & { itemName: string }>();
  return r.results.map((x) => ({ ...toNote(x), itemName: x.itemName }));
}

export async function labNiches(): Promise<string[]> {
  await ensureSchema();
  return (await db().prepare("SELECT DISTINCT niche FROM lab_items WHERE niche <> '' ORDER BY niche COLLATE NOCASE").all<{ niche: string }>()).results.map((r) => r.niche);
}

export class LabError extends Error {}
const IMAGE_URL = /\.(jpe?g|png|webp|avif|gif)(\?|$)/i;

async function mustExist(itemId: string) {
  await ensureSchema();
  const r = await db().prepare("SELECT 1 AS x FROM lab_items WHERE id = ?").bind(itemId).first();
  if (!r) throw new LabError("Product Lab item not found");
}
const touch = (itemId: string) => db().prepare("UPDATE lab_items SET updated_at = ? WHERE id = ?").bind(Date.now(), itemId);

/** Create (no id) or partially update an item: only the fields that are present change. */
export async function saveLabItem(input: ItemInput): Promise<string> {
  await ensureSchema();
  const d = db();
  const existing = input.id ? await d.prepare("SELECT * FROM lab_items WHERE id = ?").bind(input.id).first<Row>() : null;
  if (input.id && !existing) throw new LabError("Product Lab item not found");
  const prev = existing ? toItem(existing) : null;
  const name = input.name ?? prev?.name;
  if (!name) throw new LabError("Name is required");
  const start = input.startDate !== undefined ? input.startDate || null : prev?.startDate ?? null;
  const end = input.endDate !== undefined ? input.endDate || null : prev?.endDate ?? null;
  if (start && end && end < start) throw new LabError("The end date is before the start date");
  const productId = input.productId !== undefined ? input.productId || null : prev?.productId ?? null;
  if (productId && productId !== prev?.productId && !(await d.prepare("SELECT 1 AS x FROM products WHERE id = ?").bind(productId).first())) throw new LabError("Store product not found");
  let economics = prev?.economics ?? parseEconomics({});
  if (input.economics) {
    const cur = (await getSettings()).store.currency;
    const { otherCosts, ...numbers } = input.economics;
    const patch: Record<string, number> = {};
    for (const [k, v] of Object.entries(numbers)) if (v !== undefined) patch[k] = k === "confirmRate" || k === "deliveryRate" ? v : toMinor(v.toFixed(3), cur);
    const others = otherCosts?.map((c) => ({ ...c, amount: toMinor(c.amount.toFixed(3), cur) }));
    economics = parseEconomics({ ...economics, ...patch, ...(others ? { otherCosts: others } : {}) });
  }
  const vals = [name, input.niche ?? prev?.niche ?? "", input.status ?? prev?.status ?? "idea", input.priority ?? prev?.priority ?? 2, start, end, input.notes ?? prev?.notes ?? "", JSON.stringify(economics), productId];
  const now = Date.now();
  if (existing) {
    await d.prepare("UPDATE lab_items SET name=?, niche=?, status=?, priority=?, start_date=?, end_date=?, notes=?, economics=?, product_id=?, updated_at=? WHERE id=?").bind(...vals, now, existing.id).run();
    return existing.id;
  }
  const itemId = newId();
  const checklist = JSON.stringify(DEFAULT_CHECKLIST.map((text) => ({ text, done: false })));
  await d.prepare("INSERT INTO lab_items (name, niche, status, priority, start_date, end_date, notes, economics, product_id, checklist, id, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(...vals, checklist, itemId, now, now).run();
  return itemId;
}

const CHILD_TABLES = ["lab_links", "lab_assets", "lab_creatives", "lab_results", "lab_notes", "lab_ads"];

/** Delete an uploaded video only when no other item (a duplicate) still points at it. */
async function dropVideo(ref: string) {
  const used = await db().prepare("SELECT 1 AS x FROM lab_assets WHERE ref = ?").bind(ref).first();
  if (!used) await deleteFile(ref).catch(() => {});
}

export async function deleteLabItem(itemId: string) {
  await mustExist(itemId);
  const d = db();
  const videos = (await d.prepare("SELECT ref FROM lab_assets WHERE item_id = ? AND kind = 'video'").bind(itemId).all<{ ref: string }>()).results;
  await d.batch(CHILD_TABLES.map((t) => d.prepare(`DELETE FROM ${t} WHERE item_id = ?`).bind(itemId)).concat(d.prepare("DELETE FROM lab_items WHERE id = ?").bind(itemId)));
  for (const v of videos) await dropVideo(v.ref);
}

/** A fresh copy to re-test a variation: everything except results and the store product link. Starts as an idea. */
export async function duplicateLabItem(itemId: string): Promise<string> {
  await mustExist(itemId);
  const d = db(), copy = newId(), now = Date.now();
  const tables: Record<string, string> = {
    lab_links: "type, url, label, created_at",
    lab_assets: "kind, ref, name, created_at",
    lab_creatives: "hook, primary_text, headline, cta, language, platform, status, created_at, updated_at",
    lab_notes: "type, title, body, tags, pinned, author, author_kind, created_at, updated_at",
    lab_ads: "library_id, url, advertiser, page_id, status, start_date, end_date, last_seen, platforms, countries, duplicates, primary_text, headline, cta, landing_url, media_url, landing_title, landing_image, landing_price, notes, created_at, updated_at",
  };
  await d.batch([
    d.prepare(`INSERT INTO lab_items (id, name, niche, status, priority, notes, checklist, economics, scorecard, created_at, updated_at)
      SELECT ?, substr(name || ' (copy)', 1, 120), niche, 'idea', priority, notes, REPLACE(checklist, '"done":true', '"done":false'), economics, scorecard, ?, ? FROM lab_items WHERE id = ?`).bind(copy, now, now, itemId),
    ...Object.entries(tables).map(([t, cols]) => d.prepare(`INSERT INTO ${t} (id, item_id, ${cols}) SELECT lower(hex(randomblob(8))), ?, ${cols} FROM ${t} WHERE item_id = ?`).bind(copy, itemId)),
  ]);
  return copy;
}

export async function setLabArchived(ids: string[], archived: boolean) {
  await ensureSchema();
  await db().batch(ids.map((i) => db().prepare("UPDATE lab_items SET archived_at = ?, updated_at = ? WHERE id = ?").bind(archived ? Date.now() : null, Date.now(), i)));
}

export async function saveLabScores(v: z.output<typeof scoreInput>) {
  await mustExist(v.itemId);
  const row = await db().prepare("SELECT scorecard FROM lab_items WHERE id = ?").bind(v.itemId).first<{ scorecard: string }>();
  const card: Record<string, unknown> = { ...parseScorecard(row?.scorecard) };
  for (const [k, value] of Object.entries(v.scores)) { if (value === null) delete card[k]; else if (value) card[k] = value; }
  await db().prepare("UPDATE lab_items SET scorecard = ?, updated_at = ? WHERE id = ?").bind(JSON.stringify(parseScorecard(card)), Date.now(), v.itemId).run();
}

export async function saveLabNote(v: z.output<typeof noteInput>, who: { name: string; kind: "user" | "ai" }): Promise<string> {
  await mustExist(v.itemId);
  const d = db(), now = Date.now();
  const prev = v.id ? await d.prepare(`SELECT ${NOTE_COLS} FROM lab_notes WHERE id = ? AND item_id = ?`).bind(v.id, v.itemId).first<NoteRow>() : null;
  if (v.id && !prev) throw new LabError("Note not found");
  const title = v.title ?? prev?.title ?? "", body = v.body ?? prev?.body ?? "";
  if (!title && !body.trim()) throw new LabError("Write a title or some text");
  const vals = [v.type ?? prev?.type ?? "research", title, body, v.tags ? JSON.stringify(v.tags) : prev?.tags ?? "[]", (v.pinned ?? !!prev?.pinned) ? 1 : 0];
  if (prev) {
    await d.batch([d.prepare("UPDATE lab_notes SET type=?, title=?, body=?, tags=?, pinned=?, updated_at=? WHERE id=?").bind(...vals, now, prev.id), touch(v.itemId)]);
    return prev.id;
  }
  const entry = newId();
  await d.batch([d.prepare("INSERT INTO lab_notes (type, title, body, tags, pinned, id, item_id, author, author_kind, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)").bind(...vals, entry, v.itemId, who.name.slice(0, 80), who.kind, now, now), touch(v.itemId)]);
  return entry;
}

export async function appendLabNote(v: z.output<typeof noteAppendInput>) {
  await mustExist(v.itemId);
  const r = await db().prepare("UPDATE lab_notes SET body = substr(CASE WHEN body = '' THEN ? ELSE body || char(10) || char(10) || ? END, 1, 30000), updated_at = ? WHERE id = ? AND item_id = ?")
    .bind(v.text, v.text, Date.now(), v.id, v.itemId).run();
  if (!r.meta.changes) throw new LabError("Note not found");
  await touch(v.itemId).run();
}

const AD_FIELDS = {
  libraryId: "library_id", url: "url", advertiser: "advertiser", pageId: "page_id", status: "status", startDate: "start_date", endDate: "end_date", lastSeen: "last_seen",
  platforms: "platforms", countries: "countries", duplicates: "duplicates", primaryText: "primary_text", headline: "headline", cta: "cta", landingUrl: "landing_url",
  mediaUrl: "media_url", landingTitle: "landing_title", landingImage: "landing_image", landingPrice: "landing_price", notes: "notes",
} as const;
const DATE_FIELDS = new Set(["startDate", "endDate", "lastSeen"]);

/**
 * Create or partially update an ad. Without an id, an ad with the same library ID on the item is updated,
 * and only the values that carry information replace what is there (so re-pasting never wipes a record).
 */
export async function saveLabAd(v: z.output<typeof adInput>): Promise<string> {
  await mustExist(v.itemId);
  const d = db(), now = Date.now();
  let entry = v.id ?? "";
  if (entry && !(await d.prepare("SELECT 1 AS x FROM lab_ads WHERE id = ? AND item_id = ?").bind(entry, v.itemId).first())) throw new LabError("Ad not found");
  const matched = !v.id && v.libraryId ? await d.prepare("SELECT id FROM lab_ads WHERE item_id = ? AND library_id = ?").bind(v.itemId, v.libraryId).first<{ id: string }>() : null;
  if (matched) entry = matched.id;
  const cols: string[] = [], vals: unknown[] = [];
  for (const [key, col] of Object.entries(AD_FIELDS) as [keyof typeof AD_FIELDS, string][]) {
    const value = v[key];
    if (value === undefined) continue;
    if (matched && (value === "" || (key === "status" && value === "unknown") || (key === "duplicates" && value === 1) || (Array.isArray(value) && !value.length))) continue;
    cols.push(col);
    vals.push(Array.isArray(value) ? JSON.stringify(value) : DATE_FIELDS.has(key) ? value || null : value);
  }
  if (entry) {
    await d.batch([d.prepare(`UPDATE lab_ads SET ${cols.map((c) => `${c}=?`).concat("updated_at=?").join(", ")} WHERE id=?`).bind(...vals, now, entry), touch(v.itemId)]);
    return entry;
  }
  if (!v.libraryId && !v.url && !v.advertiser && !v.primaryText && !v.headline) throw new LabError("Give a library ID, an address, an advertiser or the ad text");
  entry = newId();
  cols.push("id", "item_id", "created_at", "updated_at");
  vals.push(entry, v.itemId, now, now);
  if (!cols.includes("last_seen")) { cols.push("last_seen"); vals.push(today()); }
  await d.batch([d.prepare(`INSERT INTO lab_ads (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(",")})`).bind(...vals), touch(v.itemId)]);
  return entry;
}

export async function addLabLink(v: z.output<typeof linkInput>) {
  await mustExist(v.itemId);
  const entry = newId();
  await db().batch([db().prepare("INSERT INTO lab_links (id, item_id, type, url, label, created_at) VALUES (?,?,?,?,?,?)").bind(entry, v.itemId, v.type, v.url, v.label, Date.now()), touch(v.itemId)]);
  return entry;
}

export async function addLabAsset(v: z.output<typeof assetInput>) {
  await mustExist(v.itemId);
  const entry = newId();
  await db().batch([db().prepare("INSERT INTO lab_assets (id, item_id, kind, ref, name, created_at) VALUES (?,?,?,?,?,?)").bind(entry, v.itemId, v.kind, v.ref, v.name, Date.now()), touch(v.itemId)]);
  return entry;
}

export async function saveLabCreative(v: z.output<typeof creativeInput>) {
  await mustExist(v.itemId);
  if (!v.hook && !v.primaryText && !v.headline) throw new LabError("Write a hook, a headline or the primary text");
  const vals = [v.hook, v.primaryText, v.headline, v.cta, v.language, v.platform, v.status];
  const now = Date.now();
  if (v.id) {
    const r = await db().prepare("UPDATE lab_creatives SET hook=?, primary_text=?, headline=?, cta=?, language=?, platform=?, status=?, updated_at=? WHERE id=? AND item_id=?").bind(...vals, now, v.id, v.itemId).run();
    if (!r.meta.changes) throw new LabError("Creative not found");
    await touch(v.itemId).run();
    return v.id;
  }
  const entry = newId();
  await db().batch([db().prepare("INSERT INTO lab_creatives (hook, primary_text, headline, cta, language, platform, status, id, item_id, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)").bind(...vals, entry, v.itemId, now, now), touch(v.itemId)]);
  return entry;
}

export async function addLabResult(v: z.output<typeof resultInput>) {
  await mustExist(v.itemId);
  const cur = (await getSettings()).store.currency;
  const entry = newId();
  await db().batch([
    db().prepare("INSERT INTO lab_results (id, item_id, date, spend, leads, confirmed, delivered, returned, revenue, note, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
      .bind(entry, v.itemId, v.date, toMinor(v.spend.toFixed(3), cur), v.leads, v.confirmed, v.delivered, v.returned, toMinor(v.revenue.toFixed(3), cur), v.note, Date.now()),
    touch(v.itemId),
  ]);
  return entry;
}

export async function saveLabChecklist(v: z.output<typeof checklistInput>) {
  await mustExist(v.itemId);
  await db().prepare("UPDATE lab_items SET checklist = ?, updated_at = ? WHERE id = ?").bind(JSON.stringify(v.checklist), Date.now(), v.itemId).run();
}

const ENTRY_TABLE = { link: "lab_links", asset: "lab_assets", creative: "lab_creatives", result: "lab_results", note: "lab_notes", ad: "lab_ads" } as const;
export async function removeLabEntry(v: z.output<typeof removeInput>) {
  await mustExist(v.itemId);
  const table = ENTRY_TABLE[v.kind];
  const video = v.kind === "asset" ? await db().prepare("SELECT ref FROM lab_assets WHERE id = ? AND item_id = ? AND kind = 'video'").bind(v.entryId, v.itemId).first<{ ref: string }>() : null;
  const r = await db().prepare(`DELETE FROM ${table} WHERE id = ? AND item_id = ?`).bind(v.entryId, v.itemId).run();
  if (!r.meta.changes) throw new LabError("Entry not found");
  if (video) await dropVideo(video.ref);
  await touch(v.itemId).run();
}
