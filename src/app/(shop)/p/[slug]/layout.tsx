import type { Metadata } from "next";
import { angleMetadata } from "@/features/angles/storefront";

/** Shared by every theme (themes replace the page, not this): head tags for angle landing pages. */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  return angleMetadata((await params).slug);
}

export default function ProductLayout({ children }: { children: React.ReactNode }) {
  return children;
}
