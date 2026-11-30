import { z } from "zod";
import { COST_BASES } from "./economics";
import { AD_STATUSES, CREATIVE_STATUSES, LAB_STATUSES, LANGUAGES, LINK_TYPES, NOTE_TYPES, PLATFORMS } from "./constants";
import { QUICK_KINDS } from "./classify";
import { CRITERION_IDS } from "./score";

/** Input validation for the Product Lab, shared by the admin actions and the MCP tools. Money is in major units (e.g. 149.5). */
const id = z.string().min(1).max(40);
const day = z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")]);
const money = z.coerce.number().min(0).max(10_000_000);
const rate = z.coerce.number().min(0).max(100);
const count = z.coerce.number().int().min(0).max(10_000_000);
export const httpUrl = z.string().trim().max(1000).refine((v) => /^https?:\/\/[^\s]+$/i.test(v), "Enter a full http(s) address");

export const economicsInput = z.object({
  productCost: money, shipping: money, confirmationFee: money, packaging: money, returnCost: money, sellPrice: money,
  confirmRate: rate, deliveryRate: rate,
  cpl: money.describe("Expected ad cost per lead"),
  otherCosts: z.array(z.object({ name: z.string().trim().max(60), amount: money, basis: z.enum(COST_BASES) })).max(20).describe("Extra costs; replaces the whole list"),
}).partial();

export const itemInput = z.object({
  id: id.optional(),
  name: z.string().trim().min(1, "Name is required").max(120).optional(),
  niche: z.string().trim().max(80).optional(),
  status: z.enum(LAB_STATUSES).optional(),
  priority: z.coerce.number().int().min(1).max(3).optional(),
  startDate: day.optional(),
  endDate: day.optional(),
  notes: z.string().max(20_000).optional(),
  productId: z.string().max(40).optional(),
  economics: economicsInput.optional(),
});
export const linkInput = z.object({ itemId: id, type: z.enum(LINK_TYPES), url: httpUrl, label: z.string().trim().max(160).default("") });
export const creativeInput = z.object({
  itemId: id,
  id: id.optional(),
  hook: z.string().max(500).default(""),
  primaryText: z.string().max(5000).default(""),
  headline: z.string().max(300).default(""),
  cta: z.string().max(120).default(""),
  language: z.enum(LANGUAGES).default("darija"),
  platform: z.enum(PLATFORMS).default("facebook"),
  status: z.enum(CREATIVE_STATUSES).default("draft"),
});
export const assetInput = z.discriminatedUnion("kind", [
  z.object({ itemId: id, kind: z.literal("image"), ref: z.string().regex(/^uploads\/[A-Za-z0-9._-]{4,120}$/, "Choose a file from the library"), name: z.string().max(160).default("") }),
  z.object({ itemId: id, kind: z.literal("video"), ref: z.string().regex(/^uploads\/lab-[a-z0-9]{20}\.(mp4|webm|mov)$/, "Upload the video first"), name: z.string().max(160).default("") }),
  z.object({ itemId: id, kind: z.literal("video_url"), ref: httpUrl, name: z.string().max(160).default("") }),
]);
export const resultInput = z.object({
  itemId: id,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  spend: money.default(0), leads: count.default(0), confirmed: count.default(0), delivered: count.default(0), returned: count.default(0), revenue: money.default(0),
  note: z.string().max(500).default(""),
});
export const checklistInput = z.object({ itemId: id, checklist: z.array(z.object({ text: z.string().trim().min(1).max(200), done: z.boolean() })).max(50) });
export const ENTRY_KINDS = ["link", "asset", "creative", "result", "note", "ad"] as const;
export const removeInput = z.object({ itemId: id, kind: z.enum(ENTRY_KINDS), entryId: id });
const optionalUrl = z.union([z.literal(""), httpUrl]);
const tags = z.array(z.string().trim().min(1).max(30)).max(12);
const shortList = z.array(z.string().trim().min(1).max(40)).max(20);

/** Create (itemId, no id) or partially update a note: only the fields that are present change. */
export const noteInput = z.object({
  itemId: id,
  id: id.optional(),
  type: z.enum(NOTE_TYPES).optional(),
  title: z.string().trim().max(160).optional(),
  body: z.string().max(30_000).optional().describe("Markdown. HTML is shown as text."),
  tags: tags.optional(),
  pinned: z.boolean().optional(),
});
export const noteAppendInput = z.object({ itemId: id, id, text: z.string().min(1).max(10_000) });

/** Create (no id) or partially update an ad record. */
export const adInput = z.object({
  itemId: id,
  id: id.optional(),
  libraryId: z.union([z.literal(""), z.string().regex(/^\d{5,25}$/, "The library ID is a number")]).optional(),
  url: optionalUrl.optional(),
  advertiser: z.string().trim().max(160).optional(),
  pageId: z.union([z.literal(""), z.string().regex(/^\d{3,25}$/, "The page ID is a number")]).optional(),
  status: z.enum(AD_STATUSES).optional(),
  startDate: day.optional(),
  endDate: day.optional(),
  lastSeen: day.optional(),
  platforms: shortList.optional(),
  countries: shortList.optional(),
  duplicates: z.coerce.number().int().min(1).max(100_000).optional().describe("How many ads use this creative and text"),
  primaryText: z.string().max(5000).optional(),
  headline: z.string().max(300).optional(),
  cta: z.string().max(120).optional(),
  landingUrl: optionalUrl.optional(),
  mediaUrl: optionalUrl.optional(),
  landingTitle: z.string().max(300).optional(),
  landingImage: optionalUrl.optional(),
  landingPrice: z.string().max(40).optional(),
  notes: z.string().max(5000).optional(),
});

export const scoreInput = z.object({
  itemId: id,
  scores: z.partialRecord(z.enum(CRITERION_IDS), z.union([z.null(), z.object({ score: z.number().int().min(1).max(5), reason: z.string().max(500).default("") })]))
    .describe("Per criterion 1–5 (5 is always good) with a reason; null clears it"),
});

export const quickAddInput = z.object({
  itemId: id.optional(),
  newName: z.string().trim().max(120).optional(),
  text: z.string().trim().min(1, "Paste a link or some text").max(20_000),
  kind: z.enum(QUICK_KINDS).optional(),
});
export const adTextInput = z.object({ itemId: id, text: z.string().min(10).max(20_000), url: optionalUrl.optional() });
export const bulkInput = z.object({
  ids: z.array(id).min(1, "Select at least one product").max(100),
  op: z.enum(["status", "priority", "archive", "restore", "delete"]),
  status: z.enum(LAB_STATUSES).optional(),
  priority: z.coerce.number().int().min(1).max(3).optional(),
});
export type ItemInput = z.infer<typeof itemInput>;
