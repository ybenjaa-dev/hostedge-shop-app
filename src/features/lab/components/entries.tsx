"use client";
import { useState } from "react";
import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Badge, Empty, Panel } from "@/features/admin/components/ui";
import { CopyButton } from "@/features/admin/components/copy-button";
import { useConfirm } from "@/components/confirm";
import { CREATIVE_STATUSES, LANGUAGES, LANGUAGE_LABEL, LINK_LABEL, LINK_TYPES, PLATFORMS, CREATIVE_STATUS_COLOR } from "../constants";
import { addLinkAction, removeEntryAction, saveCreativeAction } from "../actions";
import type { LabCreative, LabLink } from "../server";
import { Favicon } from "./bits";
import { str, useLabAction } from "./use-lab-action";
import { Select } from "@/components/ui/select";

export function RemoveButton({ itemId, kind, entryId, label }: { itemId: string; kind: "link" | "asset" | "creative" | "result" | "note" | "ad"; entryId: string; label: string }) {
  const { pending, call } = useLabAction();
  const confirm = useConfirm();
  return <button type="button" aria-label={`Remove ${label}`} title="Remove" disabled={pending} className="btn btn-ghost btn-sm !min-h-10 !w-10 shrink-0 !p-0 text-danger"
    onClick={async () => { if (await confirm({ message: `Remove ${label}?`, confirmLabel: "Remove", danger: true })) call(() => removeEntryAction({ itemId, kind, entryId })); }}><Trash2 className="size-4" aria-hidden /></button>;
}

export function Links({ itemId, links, canEdit }: { itemId: string; links: LabLink[]; canEdit: boolean }) {
  const { pending, call } = useLabAction();
  return (
    <div className="space-y-4">
      {canEdit && (
        <Panel title="Add a link">
          <form className="grid gap-3 sm:grid-cols-[12rem_1fr]" onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget, f = new FormData(form);
            call(() => addLinkAction({ itemId, type: str(f, "type"), url: str(f, "url"), label: str(f, "label") }), () => form.reset());
          }}>
            <div><label className="label" htmlFor="l-type">Type</label><Select id="l-type" name="type" className="field">{LINK_TYPES.map((t) => <option key={t} value={t}>{LINK_LABEL[t]}</option>)}</Select></div>
            <div><label className="label" htmlFor="l-url">Address</label><input id="l-url" name="url" type="url" required className="field" dir="ltr" placeholder="https://…" /></div>
            <div className="sm:col-span-2 flex flex-wrap items-end gap-3">
              <div className="min-w-0 flex-1"><label className="label" htmlFor="l-label">Note</label><input id="l-label" name="label" maxLength={160} className="field" placeholder="Sells at 199 MAD, 3 ads running" /></div>
              <button className="btn btn-primary" disabled={pending}><Plus className="size-4" aria-hidden />Add link</button>
            </div>
          </form>
        </Panel>
      )}
      {!links.length ? <Empty title="No links yet" hint="Save competitor pages, supplier offers and ads from the ad library." /> : (
        <ul className="card divide-y divide-line">
          {links.map((l) => (
            <li key={l.id} className="flex items-center gap-2 p-3">
              <Favicon url={l.url} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2"><Badge>{LINK_LABEL[l.type as keyof typeof LINK_LABEL] ?? l.type}</Badge>{l.label && <span dir="auto" className="text-sm font-semibold">{l.label}</span>}</p>
                <a href={l.url} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 flex items-center gap-1 text-sm text-brand hover:underline" dir="ltr"><span className="truncate">{l.url}</span><ExternalLink className="size-3.5 shrink-0" aria-hidden /></a>
              </div>
              <CopyButton value={l.url} label="Copy link" />
              {canEdit && <RemoveButton itemId={itemId} kind="link" entryId={l.id} label="this link" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const copyText = (c: LabCreative) => [c.hook, c.primaryText, c.headline, c.cta].filter(Boolean).join("\n\n");

export function Creatives({ itemId, creatives, canEdit }: { itemId: string; creatives: LabCreative[]; canEdit: boolean }) {
  const [editing, setEditing] = useState<LabCreative | "new" | null>(null);
  const { pending, call } = useLabAction();
  const c = editing && editing !== "new" ? editing : null;
  const rtl = (lang: string) => (lang === "ar" || lang === "darija" ? "auto" : "ltr");
  return (
    <div className="space-y-4">
      {canEdit && <div className="flex justify-end"><button type="button" className="btn btn-primary" onClick={() => setEditing("new")}><Plus className="size-4" aria-hidden />New ad copy</button></div>}
      {!creatives.length ? <Empty title="No ad copy yet" hint="Write hooks and captions in Darija, French or Arabic and keep track of what runs." /> : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {creatives.map((x) => (
            <li key={x.id} className="card flex flex-col gap-2 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge color="#2563eb">{LANGUAGE_LABEL[x.language as keyof typeof LANGUAGE_LABEL] ?? x.language}</Badge>
                <Badge>{cap(x.platform)}</Badge>
                <Badge color={x.status === "winner" ? "#16a34a" : x.status === "loser" ? "#dc2626" : "#d97706"}>{cap(x.status)}</Badge>
                <span className="ms-auto flex">
                  <CopyButton value={copyText(x)} label="Copy all" />
                  {canEdit && <button type="button" aria-label="Edit ad copy" className="btn btn-ghost btn-sm !min-h-10 !w-10 !p-0" onClick={() => setEditing(x)}><Pencil className="size-4" aria-hidden /></button>}
                  {canEdit && <RemoveButton itemId={itemId} kind="creative" entryId={x.id} label="this ad copy" />}
                </span>
              </div>
              {x.hook && <p dir={rtl(x.language)} className="font-extrabold">{x.hook}</p>}
              {x.primaryText && <p dir={rtl(x.language)} className="whitespace-pre-line text-sm">{x.primaryText}</p>}
              {x.headline && <p dir={rtl(x.language)} className="rounded-lg bg-sunken px-3 py-2 text-sm font-bold">{x.headline}</p>}
              {x.cta && <p dir={rtl(x.language)} className="text-xs font-bold uppercase text-muted">{x.cta}</p>}
            </li>
          ))}
        </ul>
      )}
      <Dialog open={editing !== null} onClose={() => setEditing(null)} busy={pending} title={c ? "Edit ad copy" : "New ad copy"}
        footer={<><button type="button" className="btn btn-ghost" onClick={() => setEditing(null)} disabled={pending}>Cancel</button><button type="submit" form="cr-form" className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save"}</button></>}>
        <form id="cr-form" key={c?.id ?? "new"} className="space-y-4" onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          call(() => saveCreativeAction({ itemId, id: c?.id, hook: str(f, "hook"), primaryText: str(f, "primaryText"), headline: str(f, "headline"), cta: str(f, "cta"), language: str(f, "language"), platform: str(f, "platform"), status: str(f, "status") }), () => setEditing(null));
        }}>
          <div className="grid gap-4 sm:grid-cols-3">
            <div><label className="label" htmlFor="cr-lang">Language</label><Select id="cr-lang" name="language" className="field" defaultValue={c?.language ?? "darija"}>{LANGUAGES.map((l) => <option key={l} value={l}>{LANGUAGE_LABEL[l]}</option>)}</Select></div>
            <div><label className="label" htmlFor="cr-plat">Platform</label><Select id="cr-plat" name="platform" className="field" defaultValue={c?.platform ?? "facebook"}>{PLATFORMS.map((l) => <option key={l} value={l}>{cap(l)}</option>)}</Select></div>
            <div><label className="label" htmlFor="cr-status">Status</label><Select id="cr-status" name="status" className="field" defaultValue={c?.status ?? "draft"}>{CREATIVE_STATUSES.map((l) => <option key={l} value={l} data-color={CREATIVE_STATUS_COLOR[l]}>{cap(l)}</option>)}</Select></div>
          </div>
          <div><label className="label" htmlFor="cr-hook">Hook (first line)</label><input id="cr-hook" name="hook" maxLength={500} dir="auto" className="field" defaultValue={c?.hook} data-autofocus /></div>
          <div><label className="label" htmlFor="cr-body">Primary text</label><textarea id="cr-body" name="primaryText" rows={6} maxLength={5000} dir="auto" className="field" defaultValue={c?.primaryText} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="cr-head">Headline</label><input id="cr-head" name="headline" maxLength={300} dir="auto" className="field" defaultValue={c?.headline} /></div>
            <div><label className="label" htmlFor="cr-cta">Call to action</label><input id="cr-cta" name="cta" maxLength={120} dir="auto" className="field" defaultValue={c?.cta} placeholder="Order now, pay on delivery" /></div>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
