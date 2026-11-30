"use client";
import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { fileUrl } from "@/lib/storage";

/** Which picture an angle page opens with: reorder the product's pictures for this page only. */
export function ImageOrder({ images }: { images: { id: string; key: string }[] }) {
  const [list, setList] = useState(images);
  const move = (i: number, by: number) => setList((l) => { const next = [...l]; const j = i + by; if (j < 0 || j >= next.length) return l; [next[i], next[j]] = [next[j]!, next[i]!]; return next; });
  if (!images.length) return <p className="text-sm text-muted">Add pictures to the product first.</p>;
  return (
    <div>
      <input type="hidden" name="imageOrder" value={JSON.stringify(list.map((i) => i.id))} />
      <ul className="flex flex-wrap gap-3">
        {list.map((im, i) => (
          <li key={im.id} className="w-28 rounded-xl border border-line bg-surface p-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={fileUrl(im.key, "thumb")} alt={`Picture ${i + 1}`} className="aspect-square w-full rounded-lg bg-sunken object-cover" />
            <div className="mt-1 flex items-center justify-between">
              <button type="button" className="grid size-8 place-items-center rounded-lg hover:bg-sunken disabled:opacity-30" aria-label={`Move picture ${i + 1} earlier`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowLeft className="size-4" aria-hidden /></button>
              <span className="text-[11px] font-bold text-muted">{i === 0 ? "Cover" : i + 1}</span>
              <button type="button" className="grid size-8 place-items-center rounded-lg hover:bg-sunken disabled:opacity-30" aria-label={`Move picture ${i + 1} later`} disabled={i === list.length - 1} onClick={() => move(i, 1)}><ArrowRight className="size-4" aria-hidden /></button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
