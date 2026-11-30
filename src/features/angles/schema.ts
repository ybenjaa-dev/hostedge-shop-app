import { z } from "zod";

const lang = z.enum(["fr", "ar", "en"]);
const i18n = (max: number) => z.partialRecord(lang, z.string().max(max)).default({});
const adCopy = z.object({ language: z.string().max(12), hook: z.string().max(300), primaryText: z.string().max(3000), headline: z.string().max(200), cta: z.string().max(60) });

export const angleBrief = z.object({
  hook: z.string().max(300).default(""), buyer: z.string().max(300).default(""), why: z.string().max(1000).default(""),
  objections: z.array(z.string().max(300)).max(10).default([]), adCopy: z.array(adCopy).max(12).default([]),
});

export const angleInput = z.object({
  id: z.string().max(40).optional(),
  productId: z.string().min(1).max(40),
  labItemId: z.string().max(40).nullable().optional(),
  name: z.string().trim().min(2, "Name the angle").max(80),
  slug: z.string().max(120).optional(),
  status: z.enum(["draft", "published"]).optional(),
  content: z.object({ name: i18n(200), shortDesc: i18n(600), longDesc: i18n(40_000), seoTitle: i18n(120), seoDesc: i18n(320) }).partial().optional(),
  imageOrder: z.array(z.string().max(40)).max(20).optional(),
  brief: angleBrief.optional(),
});
export type AngleInput = z.infer<typeof angleInput>;
export const angleId = z.string().min(1).max(40);
