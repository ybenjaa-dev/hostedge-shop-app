"use client";
import { useState } from "react";
import { ClipboardPaste, ExternalLink, Pencil, Plus, RefreshCw } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Badge, Empty } from "@/features/admin/components/ui";
import { AD_STATUSES } from "../constants";
import { addAdFromTextAction, fetchAdLandingAction, saveAdAction } from "../research-actions";
import { looksLikeAdText } from "../ads";
import { domainOf } from "../classify";
import type { LabAd } from "../server";
import { CopyText, RemoteImage, StrengthBadge } from "./bits";
import { AdPreview } from "./quick-add";
import { RemoveButton } from "./entries";
import { str, useLabAction } from "./use-lab-action";

const IMAGE = /\.(jpe?g|png|webp|avif|gif)(\?|$)/i;
export const adImage = (a: Pick<LabAd, "mediaUrl" | "landingImage">) => (IMAGE.test(a.mediaUrl) ? a.mediaUrl : a.landingImage);

export function AdCard({ ad, canEdit, onEdit, onPaste, compact }: { ad: LabAd; canEdit: boolean; onEdit?: () => void; onPaste?: () => void; compact?: boolean }) {
  const { pending, call } = useLabAction();
  const image = adImage(ad);
  return (
    <li className="card flex flex-col gap-2 p-3">
      <div className="flex items-start gap-3">
        {image && <span className="relative size-20 shrink-0 overflow-hidden rounded-lg bg-sunken"><RemoteImage src={image} alt="" className="size-full object-cover" /></span>}
        <div className="min-w-0 flex-1">
          <p dir="auto" className="truncate font-extrabold">{ad.advertiser || (ad.libraryId ? `Ad ${ad.libraryId}` : "Ad")}</p>
          <p className="mt-1 flex flex-wrap items-center gap-1.5"><StrengthBadge strength={ad.strength} />{ad.status !== "unknown" && <Badge color={ad.status === "active" ? "#16a34a" : "#64748b"}>{ad.status === "active" ? "Active when seen" : "Stopped"}</Badge>}</p>
          <p className="num mt-1 text-xs text-muted">{[ad.days !== null && `${ad.days} days`, ad.startDate && `since ${ad.startDate}`, `${ad.duplicates} cop${ad.duplicates === 1 ? "y" : "ies"}`, ad.platforms.join(", "), ad.countries.join(", ")].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      {ad.primaryText && <p dir="auto" className={`whitespace-pre-line text-sm ${compact ? "line-clamp-3" : "line-clamp-6"}`}>{ad.primaryText}</p>}
      {(ad.headline || ad.cta) && <p dir="auto" className="rounded-lg bg-sunken px-3 py-2 text-sm font-bold">{ad.headline}{ad.cta && <span className="ms-2 text-xs uppercase text-muted">{ad.cta}</span>}</p>}
      {(ad.landingTitle || ad.landingPrice) && <p dir="auto" className="text-xs"><b>Page:</b> {ad.landingTitle} {ad.landingPrice && <span className="num font-extrabold text-brand">{ad.landingPrice}</span>}</p>}
      {!compact && ad.notes && <p dir="auto" className="whitespace-pre-line text-xs text-muted">{ad.notes}</p>}
      <div className="mt-auto flex flex-wrap items-center gap-1 text-sm">
        {ad.url && <a href={ad.url} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-outline btn-sm">Ad Library<ExternalLink className="size-3.5" aria-hidden /></a>}
        {ad.landingUrl && <a href={ad.landingUrl} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-ghost btn-sm max-w-44"><span className="truncate">{domainOf(ad.landingUrl)}</span><ExternalLink className="size-3.5 shrink-0" aria-hidden /></a>}
        {ad.mediaUrl && !IMAGE.test(ad.mediaUrl) && <a href={ad.mediaUrl} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-ghost btn-sm">Media</a>}
        {!compact && <span className="ms-auto flex">
          {ad.primaryText && <CopyText value={[ad.primaryText, ad.headline].filter(Boolean).join("\n\n")} label="Copy ad text" />}
          {canEdit && ad.landingUrl && <button type="button" className="btn btn-ghost btn-sm !min-h-10 !w-10 !p-0" title="Read title, picture and price from the page" aria-label="Read page details" disabled={pending} onClick={() => call(() => fetchAdLandingAction({ itemId: ad.itemId, adId: ad.id }))}><RefreshCw className={`size-4 ${pending ? "animate-spin" : ""}`} aria-hidden /></button>}
          {canEdit && onPaste && <button type="button" className="btn btn-ghost btn-sm !min-h-10 !w-10 !p-0" aria-label="Fill from pasted text" title="Fill from pasted text" onClick={onPaste}><ClipboardPaste className="size-4" aria-hidden /></button>}
          {canEdit && <button type="button" className="btn btn-ghost btn-sm !min-h-10 !w-10 !p-0" aria-label="Edit ad" onClick={onEdit}><Pencil className="size-4" aria-hidden /></button>}
          {canEdit && <RemoveButton itemId={ad.itemId} kind="ad" entryId={ad.id} label="this ad" />}
        </span>}
      </div>
    </li>
  );
}

function PasteDialog({ itemId, url, onClose }: { itemId: string; url: string; onClose: () => void }) {
  const [text, setText] = useState("");
  const { pending, call } = useLabAction();
  const ready = looksLikeAdText(text) || (!!url && text.trim().length >= 10);
  return (
    <Dialog open onClose={onClose} busy={pending} title="Paste the ad text" sub="In the Ad Library, select the whole ad card (from “Active” to the button), copy, and paste it here."
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose} disabled={pending}>Cancel</button><button type="button" className="btn btn-primary" disabled={pending || !ready} onClick={() => call(() => addAdFromTextAction({ itemId, text, url }), onClose)}>{pending ? "Saving…" : "Save ad"}</button></>}>
      <div className="space-y-3">
        <textarea aria-label="Copied ad text" dir="auto" rows={9} maxLength={20000} className="field text-sm" data-autofocus value={text} onChange={(e) => setText(e.target.value)} placeholder={"Active\nLibrary ID: 1234567890\nStarted running on Nov 3, 2026\n…"} />
        {text.trim().length >= 10 && <AdPreview text={text} />}
        {text.trim().length >= 10 && !ready && <p className="text-sm font-semibold text-danger">Include the “Library ID” line so the ad can be identified.</p>}
      </div>
    </Dialog>
  );
}

const TEXT_FIELDS = [["advertiser", "Advertiser"], ["libraryId", "Library ID"], ["pageId", "Page ID"], ["url", "Ad Library address"], ["landingUrl", "Product page address"], ["mediaUrl", "Picture or video address"], ["headline", "Headline"], ["cta", "Button"], ["landingTitle", "Page title"], ["landingPrice", "Page price"], ["landingImage", "Page picture address"]] as const;

function AdForm({ itemId, ad, onClose }: { itemId: string; ad: LabAd | null; onClose: () => void }) {
  const { pending, call } = useLabAction();
  const list = (v: string) => v.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20);
  return (
    <Dialog open onClose={onClose} busy={pending} size="xl" title={ad ? "Edit ad" : "New ad"}
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose} disabled={pending}>Cancel</button><button type="submit" form="ad-form" className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save ad"}</button></>}>
      <form id="ad-form" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        call(() => saveAdAction({
          itemId, id: ad?.id, ...Object.fromEntries(TEXT_FIELDS.map(([k]) => [k, str(f, k)])),
          status: str(f, "status"), startDate: str(f, "startDate"), endDate: str(f, "endDate"), lastSeen: str(f, "lastSeen"), duplicates: str(f, "duplicates") || 1,
          platforms: list(str(f, "platforms")), countries: list(str(f, "countries")), primaryText: String(f.get("primaryText") ?? ""), notes: String(f.get("notes") ?? ""),
        }), onClose);
      }}>
        {TEXT_FIELDS.map(([k, label]) => <label key={k}><span className="label">{label}</span><input name={k} dir="auto" className="field" defaultValue={ad?.[k] ?? ""} data-autofocus={k === "advertiser" ? true : undefined} /></label>)}
        <label><span className="label">Status</span><select name="status" className="field" defaultValue={ad?.status ?? "unknown"}>{AD_STATUSES.map((s) => <option key={s} value={s}>{s[0]!.toUpperCase() + s.slice(1)}</option>)}</select></label>
        <label><span className="label">Started</span><input name="startDate" type="date" className="field" defaultValue={ad?.startDate ?? ""} /></label>
        <label><span className="label">Stopped</span><input name="endDate" type="date" className="field" defaultValue={ad?.endDate ?? ""} /></label>
        <label><span className="label">Last checked</span><input name="lastSeen" type="date" className="field" defaultValue={ad?.lastSeen ?? ""} /></label>
        <label><span className="label">Ads using this creative</span><input name="duplicates" type="number" min={1} className="field num" defaultValue={ad?.duplicates ?? 1} /></label>
        <label><span className="label">Platforms (comma separated)</span><input name="platforms" className="field" defaultValue={ad?.platforms.join(", ")} /></label>
        <label><span className="label">Countries (comma separated)</span><input name="countries" className="field" defaultValue={ad?.countries.join(", ")} placeholder="MA, SA" /></label>
        <label className="sm:col-span-2 lg:col-span-3"><span className="label">Primary text</span><textarea name="primaryText" rows={4} maxLength={5000} dir="auto" className="field" defaultValue={ad?.primaryText} /></label>
        <label className="sm:col-span-2 lg:col-span-3"><span className="label">Your notes</span><textarea name="notes" rows={2} maxLength={5000} dir="auto" className="field" defaultValue={ad?.notes} /></label>
      </form>
    </Dialog>
  );
}

export function Ads({ itemId, ads, canEdit }: { itemId: string; ads: LabAd[]; canEdit: boolean }) {
  const [editing, setEditing] = useState<LabAd | "new" | null>(null);
  const [pasting, setPasting] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {canEdit && <button type="button" className="btn btn-primary" onClick={() => setPasting("")}><ClipboardPaste className="size-4" aria-hidden />Paste ad text</button>}
        {canEdit && <button type="button" className="btn btn-outline" onClick={() => setEditing("new")}><Plus className="size-4" aria-hidden />Add by hand</button>}
        <a href="https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=MA" target="_blank" rel="noopener noreferrer" className="btn btn-ghost ms-auto">Open Ad Library<ExternalLink className="size-4" aria-hidden /></a>
      </div>
      <p className="text-xs text-muted">The store does not scrape Meta (their terms forbid it). Paste the ad card text, or let an AI agent that browses fill the fields over MCP. “Signal” is a rule of thumb from days running and copies, not proof of sales.</p>
      {!ads.length ? <Empty title="No ads recorded" hint="Save the ads you find for this product: how long they have run and how many copies there are." /> : (
        <ul className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {ads.map((a) => <AdCard key={a.id} ad={a} canEdit={canEdit} onEdit={() => setEditing(a)} onPaste={() => setPasting(a.url)} />)}
        </ul>
      )}
      {editing && <AdForm key={editing === "new" ? "new" : editing.id} itemId={itemId} ad={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {pasting !== null && <PasteDialog itemId={itemId} url={pasting} onClose={() => setPasting(null)} />}
    </div>
  );
}
