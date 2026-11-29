import "server-only";
import { getEnv } from "@/lib/env";
import { ensureSchema } from "@/db/ensure-schema";
import { newId } from "@/lib/id";
import { getSettings } from "@/lib/settings";
import { toMinor } from "@/lib/money";
import { deleteFile } from "@/lib/storage";
import { DEFAULT_CHECKLIST, type LabStatus } from "./constants";
import { parseEconomics, type Economics, type ResultRow } from "./economics";
import type { z } from "zod";
import type { assetInput, checklistInput, creativeInput, ItemInput, linkInput, removeInput, resultInput } from "./schema";

export type ChecklistEntry = { text: string; done: boolean };
export type LabItem = {
  id: string; name: string; niche: string; status: LabStatus; priority: number; startDate: string | null; endDate: string | null;
  notes: string; checklist: ChecklistEntry[]; economics: Economics; productId: string | null; createdAt: number; updatedAt: number;
};
export type LabListItem = LabItem & { cover: string | null; totals: ResultRow; creatives: number; links: number };
export type LabLink = { id: string; type: string; url: string; label: string };
export type LabAsset = { id: string; kind: "image" | "video" | "video_url"; ref: string; name: string };
export type LabCreative = { id: string; hook: string; primaryText: string; headline: string; cta: string; language: string; platform: string; status: string };
export type LabResult = ResultRow & { id: string; date: string; note: string };
export type LabFull = LabItem & { linkList: LabLink[]; assets: LabAsset[]; creativeList: LabCreative[]; results: LabResult[]; product: { id: string; name: string; status: string } | null };

type Row = { id: string; name: string; niche: string; status: LabStatus; priority: number; start_date: string | null; end_date: string | null; notes: string; checklist: string; economics: string; product_id: string | null; created_at: number; updated_at: number };

function parseChecklist(raw: string): ChecklistEntry[] {
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.flatMap((x: unknown) => (x && typeof x === "object" && "text" in x ? [{ text: String(x.text), done: "done" in x && !!x.done }] : [])) : [];
  } catch { return []; }
}
const toItem = (r: Row): LabItem => ({
  id: r.id, name: r.name, niche: r.niche, status: r.status, priority: r.priority, startDate: r.start_date, endDate: r.end_date, notes: r.notes,
  checklist: parseChecklist(r.checklist), economics: parseEconomics(r.economics), productId: r.product_id, createdAt: r.created_at, updatedAt: r.updated_at,
});
const db = () => getEnv().DB;

export async function listLabItems(f: { q?: string; status?: string; priority?: number; sort?: string } = {}): Promise<LabListItem[]> {
  await ensureSchema();
  const w: string[] = [], a: unknown[] = [];
  if (f.q?.trim()) { const like = `%${f.q.trim().replace(/[%_]/g, "")}%`; w.push("(i.name LIKE ? OR i.niche LIKE ? OR i.notes LIKE ?)"); a.push(like, like, like); }
  if (f.status) { w.push("i.status = ?"); a.push(f.status); }
  if (f.priority) { w.push("i.priority = ?"); a.push(f.priority); }
  const order = f.sort === "name" ? "i.name COLLATE NOCASE" : f.sort === "priority" ? "i.priority, i.updated_at DESC" : f.sort === "start" ? "i.start_date IS NULL, i.start_date" : "i.updated_at DESC";
  const r = await db().prepare(`SELECT i.*,
      (SELECT ref FROM lab_assets a WHERE a.item_id = i.id AND a.kind = 'image' ORDER BY a.created_at LIMIT 1) AS cover,
      (SELECT COUNT(*) FROM lab_creatives c WHERE c.item_id = i.id) AS n_creatives,
      (SELECT COUNT(*) FROM lab_links l WHERE l.item_id = i.id) AS n_links,
      t.spend, t.leads, t.confirmed, t.delivered, t.returned, t.revenue
    FROM lab_items i LEFT JOIN (SELECT item_id, SUM(spend) AS spend, SUM(leads) AS leads, SUM(confirmed) AS confirmed, SUM(delivered) AS delivered, SUM(returned) AS returned, SUM(revenue) AS revenue FROM lab_results GROUP BY item_id) t ON t.item_id = i.id
    ${w.length ? `WHERE ${w.join(" AND ")}` : ""} ORDER BY ${order} LIMIT 500`).bind(...a)
    .all<Row & { cover: string | null; n_creatives: number; n_links: number } & { [K in keyof ResultRow]: number | null }>();
  return r.results.map((x) => ({
    ...toItem(x), cover: x.cover, creatives: x.n_creatives, links: x.n_links,
    totals: { spend: x.spend ?? 0, leads: x.leads ?? 0, confirmed: x.confirmed ?? 0, delivered: x.delivered ?? 0, returned: x.returned ?? 0, revenue: x.revenue ?? 0 },
  }));
}

export async function getLabItem(itemId: string): Promise<LabFull | null> {
  await ensureSchema();
  const d = db();
  const row = await d.prepare("SELECT * FROM lab_items WHERE id = ?").bind(itemId).first<Row>();
  if (!row) return null;
  const [links, assets, creatives, results, product] = await d.batch([
    d.prepare("SELECT id, type, url, label FROM lab_links WHERE item_id = ? ORDER BY created_at").bind(itemId),
    d.prepare("SELECT id, kind, ref, name FROM lab_assets WHERE item_id = ? ORDER BY created_at").bind(itemId),
    d.prepare("SELECT id, hook, primary_text AS primaryText, headline, cta, language, platform, status FROM lab_creatives WHERE item_id = ? ORDER BY created_at DESC").bind(itemId),
    d.prepare("SELECT id, date, spend, leads, confirmed, delivered, returned, revenue, note FROM lab_results WHERE item_id = ? ORDER BY date DESC, created_at DESC").bind(itemId),
    d.prepare("SELECT id, name, status FROM products WHERE id = ?").bind(row.product_id ?? ""),
  ]);
  const p = (product!.results as { id: string; name: string; status: string }[])[0] ?? null;
  return {
    ...toItem(row),
    linkList: links!.results as LabLink[], assets: assets!.results as LabAsset[], creativeList: creatives!.results as LabCreative[], results: results!.results as LabResult[],
    product: p,
  };
}

export class LabError extends Error {}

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
    const patch: Record<string, number> = {};
    for (const [k, v] of Object.entries(input.economics)) if (v !== undefined) patch[k] = k === "confirmRate" || k === "deliveryRate" ? v : toMinor(v.toFixed(3), cur);
    economics = parseEconomics({ ...economics, ...patch });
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

export async function deleteLabItem(itemId: string) {
  await mustExist(itemId);
  const d = db();
  const videos = (await d.prepare("SELECT ref FROM lab_assets WHERE item_id = ? AND kind = 'video'").bind(itemId).all<{ ref: string }>()).results;
  await d.batch(["lab_links", "lab_assets", "lab_creatives", "lab_results"].map((t) => d.prepare(`DELETE FROM ${t} WHERE item_id = ?`).bind(itemId)).concat(d.prepare("DELETE FROM lab_items WHERE id = ?").bind(itemId)));
  await Promise.all(videos.map((v) => deleteFile(v.ref).catch(() => {})));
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

const ENTRY_TABLE = { link: "lab_links", asset: "lab_assets", creative: "lab_creatives", result: "lab_results" } as const;
export async function removeLabEntry(v: z.output<typeof removeInput>) {
  await mustExist(v.itemId);
  const table = ENTRY_TABLE[v.kind];
  const video = v.kind === "asset" ? await db().prepare("SELECT ref FROM lab_assets WHERE id = ? AND item_id = ? AND kind = 'video'").bind(v.entryId, v.itemId).first<{ ref: string }>() : null;
  const r = await db().prepare(`DELETE FROM ${table} WHERE id = ? AND item_id = ?`).bind(v.entryId, v.itemId).run();
  if (!r.meta.changes) throw new LabError("Entry not found");
  if (video) await deleteFile(video.ref).catch(() => {});
  await touch(v.itemId).run();
}
