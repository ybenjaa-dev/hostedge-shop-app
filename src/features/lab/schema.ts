import { z } from "zod";
import { CREATIVE_STATUSES, LAB_STATUSES, LANGUAGES, LINK_TYPES, PLATFORMS } from "./constants";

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
export const ENTRY_KINDS = ["link", "asset", "creative", "result"] as const;
export const removeInput = z.object({ itemId: id, kind: z.enum(ENTRY_KINDS), entryId: id });
export type ItemInput = z.infer<typeof itemInput>;
