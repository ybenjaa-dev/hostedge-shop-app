"use client";
import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { AdminForm } from "@/features/admin/components/admin-form";
import { I18nField } from "@/features/admin/components/fields";
import { RichTextField } from "@/features/admin/components/rich-text-field";
import { Panel } from "@/features/admin/components/ui";
import { Select } from "@/components/ui/select";
import type { ActionState } from "@/features/admin/run";
import { saveAngleFormAction } from "../actions";
import type { AngleContent } from "../content";
import { ImageOrder } from "./image-order";

export type AngleFormData = { id: string; productId: string; name: string; slug: string; status: "draft" | "published"; content: AngleContent; images: { id: string; key: string }[] };

export function AngleForm({ data }: { data: AngleFormData }) {
  const router = useRouter();
  const done = useCallback((s: ActionState) => { if (s?.ok && s.id && !data.id) router.push(`/admin/products/${data.productId}/angles/${s.id}`); }, [router, data.id, data.productId]);
  return (
    <AdminForm action={saveAngleFormAction} sticky submitLabel={data.id ? "Save angle page" : "Create angle page"} onDone={done}>
      <input type="hidden" name="id" value={data.id} />
      <input type="hidden" name="productId" value={data.productId} />
      <Panel title="This page">
        <div className="grid gap-4 md:grid-cols-3">
          <div><label className="label" htmlFor="angleName">Angle name (only you see it)</label><input id="angleName" name="angleName" required minLength={2} maxLength={80} defaultValue={data.name} className="field" /></div>
          <div><label className="label" htmlFor="slug">Address</label><input id="slug" name="slug" defaultValue={data.slug} dir="ltr" className="field" placeholder="made from the product and angle names" /></div>
          <div><label className="label" htmlFor="status">Status</label><Select id="status" name="status" defaultValue={data.status}><option value="draft" data-color="#d97706">Draft (hidden)</option><option value="published" data-color="#16a34a">Published</option></Select></div>
        </div>
        <p className="mt-2 text-xs text-muted">Price, stock, variants, offers and reviews come from the product. A field left empty here keeps the product’s text.</p>
      </Panel>
      <Panel title="Words">
        <div className="space-y-4">
          <I18nField label="Title" name="title" value={data.content.name} />
          <I18nField label="Short description" name="short" value={data.content.shortDesc} textarea />
          <RichTextField label="Long description" name="long" value={data.content.longDesc} />
        </div>
      </Panel>
      <Panel title="Pictures"><ImageOrder images={data.images} /></Panel>
      <Panel title="Search & share">
        <div className="space-y-4">
          <I18nField label="SEO title" name="seoTitle" value={data.content.seoTitle} />
          <I18nField label="SEO description" name="seoDesc" value={data.content.seoDesc} textarea rows={2} />
          <p className="text-xs text-muted">Search engines are told to index the main product page instead of this one.</p>
        </div>
      </Panel>
    </AdminForm>
  );
}
