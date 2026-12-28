import "server-only";
import type { Metadata } from "next";
import { siteOrigin } from "./origin";

/** What a customer's link shows in WhatsApp, texts and email apps: the business, not an ad for Cuadrix. */
export async function linkPreview(v: { title: string; description: string; business: string; logo?: string | null }): Promise<Metadata> {
  const image = v.logo ?? `${await siteOrigin()}/icon-180.png`;
  return {
    title: v.title,
    description: v.description,
    robots: { index: false, follow: false },
    openGraph: { type: "website", siteName: v.business, title: v.title, description: v.description, images: [{ url: image }] },
    twitter: { card: "summary", title: v.title, description: v.description, images: [image] },
  };
}
