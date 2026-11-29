"use client";
import { useRef, useState } from "react";
import { ExternalLink, Images, Link2, Upload } from "lucide-react";
import { Empty, Panel } from "@/features/admin/components/ui";
import { MediaPicker } from "@/features/media/media-picker";
import { useToast } from "@/components/toast";
import { fileUrl } from "@/lib/storage";
import { VIDEO_MAX } from "../constants";
import { addAssetAction } from "../actions";
import type { LabAsset } from "../server";
import { RemoveButton } from "./entries";
import { str, useLabAction } from "./use-lab-action";

export function LabMedia({ itemId, assets, canEdit }: { itemId: string; assets: LabAsset[]; canEdit: boolean }) {
  const [picker, setPicker] = useState(false);
  const [uploading, setUploading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const { pending, call } = useLabAction();

  async function upload(file: File) {
    if (file.size > VIDEO_MAX) return toast("error", "Video too large (max 25 MB).");
    setUploading(true);
    try {
      const res = await fetch("/api/admin/lab/video", { method: "POST", body: file, headers: { "Content-Type": file.type || "application/octet-stream" } });
      const r = (await res.json()) as { ok: boolean; key?: string; error?: string };
      if (!r.ok || !r.key) return toast("error", r.error ?? "Upload failed");
      call(() => addAssetAction({ itemId, kind: "video", ref: r.key, name: file.name.slice(0, 160) }));
    } catch {
      toast("error", "Upload failed");
    } finally {
      setUploading(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="space-y-4">
      {canEdit && (
        <Panel title="Add pictures and videos">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={() => setPicker(true)} disabled={pending}><Images className="size-4" aria-hidden />Add pictures</button>
            <button type="button" className="btn btn-outline" onClick={() => input.current?.click()} disabled={uploading || pending}><Upload className="size-4" aria-hidden />{uploading ? "Uploading…" : "Upload video"}</button>
            <input ref={input} type="file" accept="video/mp4,video/webm,video/quicktime" className="sr-only" aria-label="Video file" tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />
          </div>
          <p className="mt-2 text-xs text-muted">MP4, MOV or WebM up to 25 MB. For longer videos, save the link instead.</p>
          <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget, f = new FormData(form);
            call(() => addAssetAction({ itemId, kind: "video_url", ref: str(f, "url"), name: str(f, "name") }), () => form.reset());
          }}>
            <div className="min-w-0 flex-[2] basis-56"><label className="label" htmlFor="v-url">Video link</label><input id="v-url" name="url" type="url" required dir="ltr" className="field" placeholder="https://www.tiktok.com/…" /></div>
            <div className="min-w-0 flex-1 basis-40"><label className="label" htmlFor="v-name">Title</label><input id="v-name" name="name" maxLength={160} className="field" /></div>
            <button className="btn btn-outline" disabled={pending}><Link2 className="size-4" aria-hidden />Save link</button>
          </form>
        </Panel>
      )}
      {!assets.length ? <Empty title="No pictures or videos yet" hint="Keep product photos, creative drafts and reference videos here." /> : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {assets.map((a) => (
            <li key={a.id} className="card overflow-hidden">
              <div className="grid aspect-square place-items-center bg-sunken">
                {a.kind === "image" ? /* eslint-disable-next-line @next/next/no-img-element */ <a href={fileUrl(a.ref)} target="_blank" rel="noopener noreferrer" className="size-full"><img src={fileUrl(a.ref, "md")} alt={a.name} loading="lazy" className="size-full object-contain" /></a>
                  : a.kind === "video" ? <video src={fileUrl(a.ref)} controls preload="metadata" className="size-full bg-black" />
                  : <a href={a.ref} target="_blank" rel="noopener noreferrer nofollow" className="grid size-full place-items-center gap-2 p-4 text-center text-sm font-bold text-brand hover:underline"><ExternalLink className="size-6" aria-hidden />Open video</a>}
              </div>
              <div className="flex items-center gap-1 p-2">
                <p className="min-w-0 flex-1 truncate text-xs font-semibold" dir="auto">{a.name || (a.kind === "video_url" ? a.ref : a.ref.replace("uploads/", ""))}</p>
                {canEdit && <RemoveButton itemId={itemId} kind="asset" entryId={a.id} label="this file from the item" />}
              </div>
            </li>
          ))}
        </ul>
      )}
      <MediaPicker multiple open={picker} onClose={() => setPicker(false)} onPick={(items) => call(async () => {
        let last = await addAssetAction({ itemId, kind: "image", ref: items[0]!.key, name: items[0]!.name });
        for (const m of items.slice(1, 12)) last = await addAssetAction({ itemId, kind: "image", ref: m.key, name: m.name });
        return last;
      })} />
    </div>
  );
}
