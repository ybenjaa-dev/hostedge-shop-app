import { userCan } from "@/lib/auth";
import { getEnv } from "@/lib/env";
import { toMajorString } from "@/lib/money";

// Neutralise spreadsheet formula injection (=,+,-,@) and quote fields containing separators.
const esc = (v: unknown) => {
  const s = String(v ?? "");
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export async function GET(req: Request) {
  if (!(await userCan("cash.manage"))) return new Response("Unauthorized", { status: 401 });
  const u = new URL(req.url);
  const remitted = u.searchParams.get("scope") === "remitted";
  const carrier = u.searchParams.get("carrier") ?? "";
  const w = ["status = 'delivered'", `remitted = ${remitted ? 1 : 0}`];
  const args: string[] = [];
  if (carrier === "—") w.push("carrier_id IS NULL");
  else if (carrier) { w.push("carrier_id = ?"); args.push(carrier); }
  const rows = (await getEnv().DB.prepare(
    `SELECT number, name, phone, city, carrier_id AS carrier, tracking, total, carrier_fee AS fee, currency, created_at AS created, updated_at AS updated FROM orders WHERE ${w.join(" AND ")} ORDER BY updated_at ${remitted ? "DESC" : "ASC"} LIMIT 5000`,
  ).bind(...args).all<Record<string, string | number | null>>()).results;
  const day = (ms: unknown) => new Date(Number(ms)).toISOString().slice(0, 10);
  const lines = [["Order", "Customer", "Phone", "City", "Carrier", "Tracking", "Cash", "Carrier fee", "Net", "Currency", "Ordered", remitted ? "Remitted" : "Delivered"].join(",")];
  for (const o of rows) {
    const cur = String(o.currency);
    lines.push([o.number, o.name, o.phone, o.city, o.carrier, o.tracking, toMajorString(Number(o.total), cur), toMajorString(Number(o.fee ?? 0), cur), toMajorString(Number(o.total) - Number(o.fee ?? 0), cur), cur, day(o.created), day(o.updated)].map(esc).join(","));
  }
  return new Response("﻿" + lines.join("\r\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="cod-${remitted ? "remitted" : "pending"}-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
