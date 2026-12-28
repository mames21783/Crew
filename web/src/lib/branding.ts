import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { supabaseUrl } from "@/lib/env";
import { isLinkToken } from "@/lib/link-token";

/** Where the owner's logo files are kept in Supabase storage. */
export const LOGO_BUCKET = "logos";
/** Largest logo file the app accepts. The phone shrinks photos well below this first. */
export const LOGO_MAX_BYTES = 1024 * 1024;
export const LOGO_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" } as const;

/** The web address of a logo file, or null when there is none. */
export function logoUrl(path: string | null | undefined): string | null {
  if (!path || !supabaseUrl) return null;
  return `${supabaseUrl}/storage/v1/object/public/${LOGO_BUCKET}/${path}`;
}

/**
 * The logo behind a customer's estimate or invoice link. Any customer page
 * (estimate, invoice, signing) can use it. Never breaks the page: before
 * 0015_business_logo.sql is run, or on any error, it returns null.
 */
export const getPublicLogo = cache(async (token: string): Promise<string | null> => {
  if (!isLinkToken(token)) return null;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_public_branding", { p_token: token });
    if (error || !data) return null;
    return logoUrl((data as { logo_path?: string | null }).logo_path);
  } catch {
    return null;
  }
});

/** Checks the first bytes, so only real PNG, JPEG or WebP images are kept. */
export function sniffImage(bytes: Uint8Array): keyof typeof LOGO_TYPES | null {
  const b = bytes;
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}
