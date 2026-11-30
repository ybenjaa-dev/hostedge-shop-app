"use client";
import { useActionState, useCallback, useEffect, useId, useRef, useState } from "react";
import type { ActionState } from "@/features/admin/run";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, ArrowRight, Bell, Link2, Send, Users } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { SubmitButton } from "@/components/ui/submit";
import { useToast } from "@/components/toast";
import { useLangMetas } from "@/components/lang-context";
import { Field, ImageField } from "@/features/admin/components/fields";
import { fileUrl } from "@/lib/storage";
import { sendPushAction, countAudienceAction } from "../actions";
import { audienceChips, type AudienceFilter } from "../format";
import { Select } from "@/components/ui/select";

const TITLE_MAX = 80, BODY_MAX = 200;
const LINK_OK = /^(\/[^\s]*|https?:\/\/[^\s]+)$/;
const BLANK = { title: "", body: "", url: "", lang: "", ordered: "", country: "", city: "" };

/** Counter that turns amber near the limit. */
const Count = ({ n, max }: { n: number; max: number }) => <span className={`num ${n > max * 0.9 ? "font-bold text-warn" : ""}`}>{n}/{max}</span>;

/** How the notification will look on a phone. */
function DevicePreview({ brand, title, body, image, host }: { brand: { name: string; icon: string }; title: string; body: string; image: string; host: string }) {
  return (
    <div aria-hidden>
      <p className="label">Preview</p>
      <div className="rounded-3xl border border-line bg-gradient-to-b from-sunken to-bg p-3">
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-line" />
        <div className="overflow-hidden rounded-2xl bg-surface shadow-md">
          <div className="flex gap-3 p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {brand.icon ? <img src={brand.icon} alt="" className="size-10 shrink-0 rounded-xl object-cover" /> : <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-sm font-bold text-brand-ink">{brand.name.slice(0, 1)}</span>}
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1 text-[11px] text-muted"><span className="truncate">{brand.name}</span><span>·</span><span>now</span>{host && <><span>·</span><span className="truncate">{host}</span></>}</p>
              <p className="mt-0.5 truncate text-sm font-bold">{title || "Your title"}</p>
              <p className="line-clamp-3 text-[13px] leading-snug text-muted">{body || "Your message appears here."}</p>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {image && <img src={image} alt="" className="aspect-[2/1] w-full object-cover" />}
        </div>
      </div>
    </div>
  );
}

/** "New notification" button + dialog: write → review (recipient count) → send. */
export function SendModal({ total, countries, cities, brand }: { total: number; countries: string[]; cities: string[]; brand: { name: string; icon: string } }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"write" | "review">("write");
  const [f, setF] = useState(BLANK);
  const [image, setImage] = useState("");
  const [tried, setTried] = useState(false);
  const [count, setCount] = useState<{ key: string; n: number }>({ key: "", n: total });
  const metas = useLangMetas();
  const toast = useToast();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const uid = useId();
  const set = (k: keyof typeof BLANK) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  const urlBad = f.url.trim() !== "" && !LINK_OK.test(f.url.trim());
  const errs = { title: !f.title.trim() ? "Add a title." : "", body: !f.body.trim() ? "Write a message." : "", url: urlBad ? "Start with / (a page of your store) or https://." : "" };
  const valid = !errs.title && !errs.body && !errs.url;

  const close = useCallback(() => { setOpen(false); setStep("write"); setTried(false); }, []);
  const reset = useCallback(() => { setF(BLANK); setImage(""); setCount({ key: "", n: total }); }, [total]);

  const [, action] = useActionState(async (prev: ActionState, fd: FormData): Promise<ActionState> => {
    const r = await sendPushAction(prev, fd);
    if (r?.error) toast("error", r.error);
    else if (r?.ok) { toast("success", r.message ?? "Sent"); close(); reset(); router.refresh(); }
    return r;
  }, undefined);

  // live recipient count for the chosen audience (a result that doesn't match the current filters means "counting")
  const key = `${f.lang}|${f.country}|${f.city}|${f.ordered}`;
  useEffect(() => {
    if (!open) return;
    let live = true;
    const t = setTimeout(async () => {
      const fd = new FormData();
      for (const k of ["lang", "country", "city", "ordered"] as const) fd.set(k, f[k]);
      const n = await countAudienceAction(fd);
      if (live) setCount({ key, n });
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [open, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = count.n, counting = count.key !== key && !(count.key === "" && key === "|||");

  const next = () => { setTried(true); if (valid) { setStep("review"); setTried(false); } };
  const audience: AudienceFilter = { ...(f.lang ? { lang: f.lang } : {}), ...(f.country ? { country: f.country } : {}), ...(f.city ? { city: f.city } : {}), ...(f.ordered === "yes" || f.ordered === "no" ? { ordered: f.ordered } : {}) };
  const chips = audienceChips(audience, (c) => metas.find((m) => m.code === c)?.native ?? c.toUpperCase());
  const host = f.url.startsWith("http") ? (() => { try { return new URL(f.url).host; } catch { return ""; } })() : "";
  const imgSrc = image ? fileUrl(image) : "";
  const show = (cond: boolean, msg: string) => (tried && cond ? <p className="err" role="alert">{msg}</p> : null);

  return (
    <>
      <button type="button" className="btn btn-primary" onClick={() => setOpen(true)} aria-haspopup="dialog"><Bell className="size-4" aria-hidden />New notification</button>
      <form ref={formRef} action={action} noValidate
        onSubmit={(e) => { if (step !== "review" || !valid) { e.preventDefault(); if (step === "write") next(); } }}
        onKeyDown={(e) => { if (e.key === "Enter" && e.target instanceof HTMLInputElement) { e.preventDefault(); if (step === "write") next(); } }}>
      <Dialog open={open} onClose={close} size="xl" title={step === "write" ? "New notification" : "Review & send"}
        sub={step === "write" ? "Step 1 of 2 — write the message and choose who gets it." : "Step 2 of 2 — check everything before it goes out."}
        footer={step === "write" ? (
          <>
            <button type="button" className="btn btn-ghost" onClick={close}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={next}>Review<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-ghost me-auto" onClick={() => setStep("write")}><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />Back</button>
            <button type="button" className="btn btn-ghost" onClick={close}>Cancel</button>
            <SubmitButton className="btn btn-primary" pendingText="Sending…" disabled={n === 0 || counting}><Send className="size-4" aria-hidden />Send to {n} device{n === 1 ? "" : "s"}</SubmitButton>
          </>
        )}>
        <div className="grid gap-6 md:grid-cols-[1fr_17rem]">
          <div className="min-w-0 space-y-4">
            <div hidden={step !== "write"} className="space-y-4">
              <Field label="Title" htmlFor={`${uid}-t`} hint={undefined}>
                <input id={`${uid}-t`} data-autofocus name="title" required maxLength={TITLE_MAX} value={f.title} onChange={set("title")} aria-invalid={tried && !!errs.title} className="field" placeholder="Flash sale −30% today" />
                <p className="mt-1 flex justify-between text-xs text-muted"><span>Shown in bold. Keep it under ~40 characters.</span><Count n={f.title.length} max={TITLE_MAX} /></p>
                {show(!!errs.title, errs.title)}
              </Field>
              <Field label="Message" htmlFor={`${uid}-b`}>
                <textarea id={`${uid}-b`} name="body" required rows={3} maxLength={BODY_MAX} value={f.body} onChange={set("body")} aria-invalid={tried && !!errs.body} className="field" placeholder="Free delivery on every order until midnight." />
                <p className="mt-1 flex justify-between text-xs text-muted"><span>Phones cut long text — lead with the offer.</span><Count n={f.body.length} max={BODY_MAX} /></p>
                {show(!!errs.body, errs.body)}
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Opens (page or link)" htmlFor={`${uid}-u`}>
                  <div className="relative"><Link2 className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden /><input id={`${uid}-u`} name="url" maxLength={300} dir="ltr" value={f.url} onChange={set("url")} aria-invalid={tried && !!errs.url} className="field !ps-9" placeholder="/shop or /p/my-product" /></div>
                  <p className="mt-1 text-xs text-muted">Empty opens the home page.</p>
                  {show(!!errs.url, errs.url)}
                </Field>
                <ImageField label="Big picture (optional)" name="image" hint="Shown on Android and desktop. 2:1 works best." />
              </div>
              <fieldset className="rounded-2xl border border-line p-4">
                <legend className="label !px-1">Who receives it</legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Language" htmlFor={`${uid}-l`}><Select id={`${uid}-l`} name="lang" className="field" value={f.lang} onChange={set("lang")}><option value="">All languages</option>{metas.map((m) => <option key={m.code} value={m.code}>{m.native}</option>)}</Select></Field>
                  <Field label="Customers" htmlFor={`${uid}-o`}><Select id={`${uid}-o`} name="ordered" className="field" value={f.ordered} onChange={set("ordered")}><option value="">Everyone</option><option value="yes">Already ordered</option><option value="no">Never ordered</option></Select></Field>
                  <Field label="Country" htmlFor={`${uid}-c`}><Select id={`${uid}-c`} name="country" className="field" value={f.country} onChange={set("country")}><option value="">All countries</option>{countries.map((c) => <option key={c} value={c}>{c}</option>)}</Select></Field>
                  <Field label="City" htmlFor={`${uid}-ci`}><Select id={`${uid}-ci`} name="city" className="field" value={f.city} onChange={set("city")}><option value="">All cities</option>{cities.map((c) => <option key={c} value={c}>{c}</option>)}</Select></Field>
                </div>
                <p className="mt-3 flex items-center gap-2 text-sm font-semibold" aria-live="polite"><Users className="size-4 text-brand" aria-hidden />{counting ? "Counting…" : `${n} subscribed device${n === 1 ? "" : "s"} match`}</p>
              </fieldset>
            </div>

            <div hidden={step !== "review"} className="space-y-4">
              <dl className="divide-y divide-line rounded-2xl border border-line text-sm">
                {([["Title", f.title], ["Message", f.body], ["Opens", f.url.trim() || "/ (home page)"], ["Picture", image ? "Attached" : "None"]] as const).map(([k, v]) => (
                  <div key={k} className="grid gap-1 px-4 py-2.5 sm:grid-cols-[7rem_1fr]"><dt className="font-semibold text-muted">{k}</dt><dd className="min-w-0 break-words" dir="auto">{v}</dd></div>
                ))}
                <div className="grid gap-1 px-4 py-2.5 sm:grid-cols-[7rem_1fr]"><dt className="font-semibold text-muted">Audience</dt><dd className="flex flex-wrap gap-1.5">{chips.length ? chips.map((c) => <span key={c} className="rounded-full bg-sunken px-2.5 py-0.5 text-xs font-bold">{c}</span>) : <span>Everyone who subscribed</span>}</dd></div>
              </dl>
              {n === 0 ? (
                <p className="flex items-start gap-2 rounded-xl bg-warn/10 p-3 text-sm font-medium" role="alert"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />Nobody matches this audience yet, so nothing can be sent. Go back and widen it.</p>
              ) : (
                <p className="flex items-start gap-2 rounded-xl bg-brand-soft p-3 text-sm font-semibold"><Users className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />This will go to {n} device{n === 1 ? "" : "s"}. Sent notifications can’t be recalled.</p>
              )}
            </div>
          </div>
          <div className="md:sticky md:top-0 md:self-start"><DevicePreview brand={brand} title={f.title} body={f.body} image={imgSrc} host={host} /></div>
          {/* the image key lives in the ImageField's hidden input; mirror it so the preview can show it */}
          <ImageWatcher form={formRef} onKey={setImage} />
        </div>
      </Dialog>
      </form>
    </>
  );
}

/** Tracks the hidden `image` input (set by the media picker) so the preview and review step can show it. */
function ImageWatcher({ form, onKey }: { form: React.RefObject<HTMLFormElement | null>; onKey: (k: string) => void }) {
  useEffect(() => {
    const el = form.current; if (!el) return;
    const read = () => onKey((el.elements.namedItem("image") as HTMLInputElement | null)?.value ?? "");
    el.addEventListener("input", read); el.addEventListener("change", read);
    return () => { el.removeEventListener("input", read); el.removeEventListener("change", read); };
  }, [form, onKey]);
  return null;
}
