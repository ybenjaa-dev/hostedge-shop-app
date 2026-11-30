import type { Metadata } from "next";
import { angleMetadata, isAngleSlug } from "@/features/angles/storefront";
import { AngleBeacon } from "@/features/angles/components/angle-beacon";

/** Shared by every theme (themes replace the page, not this): head tags for angle landing pages. */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  return angleMetadata((await params).slug);
}

export default async function ProductLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const angle = await isAngleSlug(decodeURIComponent(slug));
  return (
    <>
      {children}
      {angle && <AngleBeacon slug={decodeURIComponent(slug)} />}
    </>
  );
}
