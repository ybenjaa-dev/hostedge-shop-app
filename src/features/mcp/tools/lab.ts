import "server-only";
import { z } from "zod";
import { fileUrl } from "@/lib/storage";
import { addAssetAction, addLinkAction, addResultAction, createProductFromItemAction, deleteItemAction, removeEntryAction, saveChecklistAction, saveCreativeAction, saveItemAction } from "@/features/lab/actions";
import { getLabItem, listLabItems } from "@/features/lab/server";
import { decide, funnel, planVerdict, totals, unitMath, type Economics } from "@/features/lab/economics";
import { LAB_STATUSES, VIDEO_MAX } from "@/features/lab/constants";
import { checklistInput, creativeInput, httpUrl, itemInput, linkInput, removeInput, resultInput } from "@/features/lab/schema";
import { tool, ToolError } from "../protocol";
import { check, imageSource, money, storeImage } from "../helpers";
import { overallScore } from "@/features/lab/score";

const itemId = z.string().min(1).max(40);

async function numbers(e: Economics, leads = 100) {
  const { major } = await money();
  const m = unitMath(e);
  return {
    economics: { productCost: major(e.productCost), shipping: major(e.shipping), confirmationFee: major(e.confirmationFee), packaging: major(e.packaging), returnCost: major(e.returnCost), sellPrice: major(e.sellPrice), confirmRate: e.confirmRate, deliveryRate: e.deliveryRate, cpl: major(e.cpl), otherCosts: e.otherCosts.map((c) => ({ ...c, amount: major(c.amount) })) },
    verdict: planVerdict(e),
    earnings: (({ revenue, ads, other, profit, roas }) => ({ leads, revenue: major(revenue), adSpend: major(ads), otherCosts: major(other), netProfit: major(profit), roas }))(funnel(e, leads)),
    breakeven: { marginPerDelivery: major(m.margin), maxCostPerLead: major(m.breakevenCpl), maxCostPerDelivery: major(m.breakevenCpa) },
  };
}

async function view(idValue: string, leads?: number) {
  const item = await getLabItem(idValue);
  if (!item) throw new ToolError("Product Lab item not found");
  const { currency, major } = await money();
  const t = totals(item.results, item.economics);
  const { economics, linkList, creativeList, assets, results, noteList, adList, scorecard, ...rest } = item;
  return {
    ...rest, currency, ...(await numbers(economics, leads)),
    links: linkList, creatives: creativeList, ads: adList, notesList: noteList, scorecard, overall: overallScore(scorecard),
    assets: assets.map((a) => ({ ...a, url: a.kind === "video_url" ? a.ref : fileUrl(a.ref) })),
    results: results.map((r) => ({ ...r, spend: major(r.spend), revenue: major(r.revenue) })),
    totals: { ...t, spend: major(t.spend), revenue: major(t.revenue), cpl: major(t.cpl), cpa: major(t.cpa), profit: major(t.profit) },
    advice: decide(results, economics),
  };
}

export const itemView = view;
export const labTools = [
  tool("lab_list", "read", "Products being researched or tested (Product Lab).", z.object({ q: z.string().max(80).optional(), status: z.enum(LAB_STATUSES).optional(), niche: z.string().max(80).optional(), archived: z.boolean().optional() }), async (a) => {
    const { major } = await money();
    return (await listLabItems(a)).map((i) => ({ id: i.id, name: i.name, niche: i.niche, status: i.status, priority: i.priority, score: i.score, ads: i.ads, notes: i.noteCount, adSignal: i.ads ? i.strength.label : null, startDate: i.startDate, endDate: i.endDate, productId: i.productId, spend: major(i.totals.spend), leads: i.totals.leads, advice: decide(i.totals.leads || i.totals.spend ? [i.totals] : [], i.economics).title }));
  }),
  tool("lab_get", "read", `One lab item with links, creatives, pictures, results and the computed numbers. Videos can be uploaded in the admin (max ${VIDEO_MAX / 1024 / 1024} MB); here, add video links.`, z.object({ id: itemId, leads: z.number().int().min(1).max(1_000_000).optional().describe("Leads to project earnings for (default 100)") }), async (a) => view(a.id, a.leads)),
  tool("lab_save_item", "write", "Add a product to the lab (no id) or change one (with id): stage, priority, dates, notes, linked product and unit economics.", itemInput, async (a) => view(check(await saveItemAction(a)).id!)),
  tool("lab_add_link", "write", "Save a competitor, supplier, ad library, landing page or inspiration link.", linkInput, async (a) => ({ entryId: check(await addLinkAction(a)).id })),
  tool("lab_add_media", "write", "Attach a picture (url or base64), an existing media key, or a video link.", imageSource.extend({ itemId, key: z.string().max(200).optional(), videoUrl: httpUrl.optional() }), async ({ itemId: item, key, videoUrl, ...src }) => {
    if (videoUrl) return { entryId: check(await addAssetAction({ itemId: item, kind: "video_url", ref: videoUrl, name: src.name ?? "" })).id };
    const ref = key ?? (await storeImage(src)).key;
    return { entryId: check(await addAssetAction({ itemId: item, kind: "image", ref, name: src.name ?? "" })).id, key: ref };
  }),
  tool("lab_save_creative", "write", "Add or change (with id) an ad copy: hook, primary text, headline, call to action, language, platform, status.", creativeInput, async (a) => ({ entryId: check(await saveCreativeAction(a)).id })),
  tool("lab_log_results", "write", "Log one day or batch of test results (spend and revenue in store currency).", resultInput, async (a) => { check(await addResultAction(a)); const v = await view(a.itemId); return { totals: v.totals, advice: v.advice }; }),
  tool("lab_set_checklist", "write", "Replace the launch checklist of an item.", checklistInput, async (a) => ({ message: check(await saveChecklistAction(a)).message })),
  tool("lab_create_product", "write", "Create a draft store product from a lab item and link them.", z.object({ itemId }), async (a) => ({ productId: check(await createProductFromItemAction(a.itemId)).id })),
  tool("lab_remove_entry", "destructive", "Remove a link, picture/video, creative, result row, note or ad from a lab item.", removeInput, async (a) => ({ message: check(await removeEntryAction(a)).message })),
  tool("lab_delete_item", "destructive", "Delete a lab item with everything in it.", z.object({ id: itemId }), async (a) => ({ message: check(await deleteItemAction(a.id)).message })),
];
