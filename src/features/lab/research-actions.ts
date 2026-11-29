"use server";
import { z } from "zod";
import { run, audit, type ActionState } from "@/features/admin/run";
import { fail, firstError } from "@/features/settings/lib";
import { storeImage } from "@/features/mcp/helpers";
import { FetchBlocked } from "@/features/mcp/safe-fetch";
import { ToolError } from "@/features/mcp/protocol";
import { adInput, adTextInput, bulkInput, httpUrl, noteAppendInput, noteInput, quickAddInput, scoreInput } from "./schema";
import { classify, domainOf, QUICK_LABEL } from "./classify";
import { parseAdLibraryUrl, parseAdText } from "./ads";
import { fetchLanding } from "./landing-server";
import { mutate, refreshLab } from "./mutate";
import * as lab from "./server";

const id = z.string().min(1).max(40);

export async function saveNoteAction(input: unknown) {
  return mutate(noteInput, input, "lab.note.save", async (v, who) => ({ itemId: v.itemId, id: await lab.saveLabNote(v, who), message: "Note saved" }));
}
export async function appendNoteAction(input: unknown) {
  return mutate(noteAppendInput, input, "lab.note.append", async (v) => { await lab.appendLabNote(v); return { itemId: v.itemId, id: v.id, message: "Added to the note" }; });
}
export async function saveAdAction(input: unknown) {
  return mutate(adInput, input, "lab.ad.save", async (v) => {
    const fromUrl = v.url ? parseAdLibraryUrl(v.url) : null;
    const patch = { ...v, libraryId: v.libraryId || (fromUrl?.kind === "ad" ? fromUrl.libraryId : v.libraryId), pageId: v.pageId || (fromUrl?.kind === "search" ? fromUrl.pageId : v.pageId) };
    return { itemId: v.itemId, id: await lab.saveLabAd(patch), message: "Ad saved" };
  });
}

/** The record an ad's pasted text (and, when given, its library address) describes. */
function adFromText(itemId: string, text: string, url?: string) {
  const p = parseAdText(text);
  const fromUrl = url ? parseAdLibraryUrl(url) : null;
  const libraryId = p.libraryId || (fromUrl?.kind === "ad" ? fromUrl.libraryId : "");
  return adInput.parse({
    itemId, libraryId, url: fromUrl?.url ?? (libraryId ? `https://www.facebook.com/ads/library/?id=${libraryId}` : ""),
    advertiser: p.advertiser, status: p.status, startDate: p.startDate, endDate: p.endDate, lastSeen: new Date().toISOString().slice(0, 10), platforms: p.platforms,
    duplicates: p.duplicates, primaryText: p.primaryText, headline: p.headline, cta: p.cta, landingUrl: p.domain ? `https://${p.domain}` : "",
  });
}

export async function addAdFromTextAction(input: unknown) {
  return mutate(adTextInput, input, "lab.ad.paste", async (v) => ({ itemId: v.itemId, id: await lab.saveLabAd(adFromText(v.itemId, v.text, v.url || undefined)), message: "Ad added" }));
}

/** Fill an ad's landing title, picture and price from the advertiser's own page. */
export async function fetchAdLandingAction(input: unknown) {
  return mutate(z.object({ itemId: id, adId: id, url: httpUrl.optional() }), input, "lab.ad.landing", async (v) => {
    const ad = (await lab.getLabItem(v.itemId))?.adList.find((a) => a.id === v.adId);
    if (!ad) throw new lab.LabError("Ad not found");
    const url = v.url ?? ad.landingUrl;
    if (!url) throw new lab.LabError("Add the advertiser's product page address first");
    try {
      const meta = await fetchLanding(url);
      await lab.saveLabAd({ itemId: v.itemId, id: v.adId, landingUrl: url, landingTitle: meta.title, landingImage: meta.image, landingPrice: meta.price });
    } catch (e) {
      if (e instanceof FetchBlocked) throw new lab.LabError(e.message);
      if (e instanceof Error && /abort|timeout|fetch/i.test(`${e.name} ${e.message}`)) throw new lab.LabError("The page did not answer");
      throw e;
    }
    return { itemId: v.itemId, id: v.adId, message: "Page details saved" };
  });
}

export async function saveScoreAction(input: unknown) {
  return mutate(scoreInput, input, "lab.score.save", async (v) => { await lab.saveLabScores(v); return { itemId: v.itemId, message: "Score saved" }; });
}

export async function duplicateItemAction(itemId: unknown) {
  return mutate(id, itemId, "lab.item.duplicate", async (v) => { const copy = await lab.duplicateLabItem(v); return { itemId: copy, id: copy, message: "Duplicated" }; });
}

export async function bulkItemsAction(input: unknown): Promise<ActionState> {
  return run("lab.edit", async (user) => {
    const p = bulkInput.safeParse(input);
    if (!p.success) return fail(firstError(p.error));
    const { ids, op, status, priority } = p.data;
    if (op === "status" && !status) return fail("Choose a stage");
    if (op === "priority" && !priority) return fail("Choose a priority");
    try {
      if (op === "archive" || op === "restore") await lab.setLabArchived(ids, op === "archive");
      else for (const itemId of ids) {
        if (op === "delete") await lab.deleteLabItem(itemId);
        else await lab.saveLabItem(op === "status" ? { id: itemId, status } : { id: itemId, priority });
      }
    } catch (e) {
      if (e instanceof lab.LabError) return fail(e.message);
      throw e;
    }
    await audit(user, `lab.items.${op}`, "lab", ids.join(","));
    refreshLab();
    for (const itemId of ids) refreshLab(itemId);
    const done = { status: "moved", priority: "updated", archive: "archived", restore: "restored", delete: "deleted" }[op];
    return { message: `${ids.length} product${ids.length === 1 ? "" : "s"} ${done}` };
  });
}

/** The quick-add box: one pasted link or text, filed where it belongs. Creates the product first when none is given. */
export async function quickAddAction(input: unknown): Promise<ActionState> {
  return mutate(quickAddInput, input, "lab.quick.add", async (v, who) => {
    const found = classify(v.text)!;
    const kind = v.kind ?? found.kind;
    const url = found.url;
    if (kind !== "note" && kind !== "ad" && !url) throw new lab.LabError(`${QUICK_LABEL[kind]} needs a web address`);
    if (url && !httpUrl.safeParse(url).success) throw new lab.LabError("That address is too long or not valid");
    const itemId = v.itemId ?? (await lab.saveLabItem({ name: v.newName || (kind === "note" ? found.label : parseAdText(v.text).advertiser || domainOf(url)).slice(0, 120) || "New product idea" }));
    let message = "Added";
    if (kind === "ad") {
      const ad = parseAdLibraryUrl(url);
      if (url && ad?.kind !== "ad") throw new lab.LabError("That is not an Ad Library ad address");
      await lab.saveLabAd(ad?.kind === "ad" ? { itemId, libraryId: ad.libraryId, url: ad.url } : adFromText(itemId, v.text));
      message = url ? "Ad added. Paste its text in Ads to fill in the details." : "Ad added from the text";
    } else if (kind === "image") {
      try {
        const stored = await storeImage({ url, name: found.kind === "image" ? found.label : undefined });
        await lab.addLabAsset({ itemId, kind: "image", ref: stored.key, name: found.label.slice(0, 160) });
        message = "Picture saved";
      } catch (e) {
        if (e instanceof ToolError || e instanceof FetchBlocked) throw new lab.LabError(`${e.message}. You can save it as a link instead.`);
        throw e;
      }
    } else if (kind === "video") {
      await lab.addLabAsset({ itemId, kind: "video_url", ref: url, name: "" });
      message = "Video link saved";
    } else if (kind === "note") {
      await lab.saveLabNote({ itemId, title: found.label, body: v.text }, who);
      message = "Note saved";
    } else {
      let label = found.kind === "ad_search" ? found.label : "";
      if (kind === "competitor") label = await fetchLanding(url).then((m) => [m.title, m.price].filter(Boolean).join(" · ").slice(0, 160)).catch(() => "");
      await lab.addLabLink({ itemId, type: kind === "ad_search" ? "ad_library" : kind, url, label });
      message = "Link saved";
    }
    return { itemId, id: itemId, message };
  });
}
