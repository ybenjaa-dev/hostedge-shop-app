"use client";
import { useState } from "react";
import { ExternalLink, Globe, Link2 } from "lucide-react";
import { AdminForm } from "@/features/admin/components/admin-form";
import { Field, I18nField, Toggle } from "@/features/admin/components/fields";
import { RichTextField } from "@/features/admin/components/rich-text-field";
import { CopyButton } from "@/features/admin/components/copy-button";
import { Panel } from "@/features/admin/components/ui";
import { parseI18n } from "@/lib/i18n-core";
import { savePage } from "../pages-actions";

type Row = { id: string; slug: string; title: string; body: string; published: boolean; position: number };
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const slugify = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

export function PageForm({ page, nextPosition = 0 }: { page?: Row; nextPosition?: number }) {
  const [slug, setSlug] = useState(page?.slug ?? "");
  const [touched, setTouched] = useState(!!page);
  const bad = slug !== "" && !SLUG.test(slug);
  // new pages: follow the English (else French) title until the slug is edited by hand
  const follow = (e: React.FormEvent<HTMLDivElement>) => {
    if (touched) return;
    const form = e.currentTarget.closest("form");
    const val = (l: string) => (form?.elements.namedItem(`title.${l}`) as HTMLInputElement | null)?.value ?? "";
    setSlug(slugify(val("en") || val("fr")));
  };
  const path = `/page/${slug || "…"}`;
  return (
    <AdminForm action={savePage} submitLabel={page ? "Save page" : "Create page"} sticky>
      <input type="hidden" name="id" value={page?.id ?? ""} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <Panel title="Content">
          <div className="space-y-5">
            <div onInput={follow}><I18nField label="Title" name="title" value={page ? parseI18n(page.title) : {}} hint="Add it in every language you sell in — the storefront shows the visitor's language." /></div>
            <RichTextField label="Body" name="body" value={page ? parseI18n(page.body) : {}} minHeight="18rem" hint="Use headings and lists to make policies easy to scan." />
          </div>
        </Panel>
        <div className="space-y-5 lg:sticky lg:top-20">
          <Panel title="Visibility">
            <Toggle name="published" label="Published" hint="Off = draft: hidden from the storefront and the footer." defaultChecked={page?.published ?? true} />
          </Panel>
          <Panel title="Address">
            <div className="space-y-4">
              <Field label="Slug" htmlFor="slug" hint="Lowercase letters, numbers and hyphens.">
                <input id="slug" name="slug" required value={slug} onChange={(e) => { setTouched(true); setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-")); }} pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={60} dir="ltr" aria-invalid={bad} className="field" />
                {bad && <p className="err">Use only a–z, 0–9 and single hyphens (no leading or trailing hyphen).</p>}
              </Field>
              <div className="flex items-center gap-1 rounded-xl border border-line bg-sunken px-3 py-2 text-sm" dir="ltr">
                <Globe className="size-4 shrink-0 text-muted" aria-hidden /><code className="min-w-0 flex-1 truncate">{path}</code>
                {slug && !bad && <CopyButton value={path} label="Copy link" />}
                {page && page.published && <a href={`/page/${page.slug}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm !min-h-9 !w-9 !p-0" aria-label="View on the store"><ExternalLink className="size-4" aria-hidden /></a>}
              </div>
              <Field label="Position" htmlFor="position" hint="Lower numbers come first in the footer.">
                <input id="position" name="position" type="number" min={0} max={9999} defaultValue={page?.position ?? nextPosition} className="field num" />
              </Field>
              <p className="flex items-start gap-2 text-xs text-muted"><Link2 className="mt-0.5 size-3.5 shrink-0" aria-hidden />Changing the slug of a live page breaks old links to it.</p>
            </div>
          </Panel>
        </div>
      </div>
    </AdminForm>
  );
}
