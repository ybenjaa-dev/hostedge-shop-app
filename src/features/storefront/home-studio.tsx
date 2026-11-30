/**
 * Shared shape of a theme's home page. Each theme's `HomeView` is used by both the live storefront and the
 * Appearance studio; without `wrap` it renders exactly the live page.
 */
import { Fragment, type ReactNode } from "react";
import type { Category, ProductCard, ReviewRow } from "@/features/catalog/queries";
import type { TFn } from "@/lib/dict";
import type { Lang } from "@/lib/i18n-core";
import type { Settings } from "@/lib/settings";

/** Studio hook: wraps a section so the editor can outline and select it. `visible` is false when hidden on the live site. */
export type HomeWrap = (id: string, node: ReactNode, visible: boolean) => ReactNode;
export type HomeData = { cats: Category[]; featured: ProductCard[]; best: ProductCard[]; reviews: ReviewRow[] };
export type HomeViewProps = { s: Settings; lang: Lang; t: TFn; data: HomeData; codMode: boolean; wrap?: HomeWrap };

/** The studio also lists hidden sections (shown faded) so they can be switched back on. */
export const homeSections = (s: Settings, studio: boolean) => (studio ? s.home.sections : s.home.sections.filter((x) => x.visible));

export function framed(wrap: HomeWrap | undefined, id: string, node: ReactNode, visible: boolean): ReactNode {
  if (!wrap) return node;
  const body = node ?? <p className="mx-auto my-4 max-w-3xl border border-dashed border-line p-6 text-center text-sm text-muted">{id}</p>;
  return <Fragment key={id}>{wrap(id, body, visible)}</Fragment>;
}
