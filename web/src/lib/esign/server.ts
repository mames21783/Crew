import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";

/** SHA-256 of the text, as 64 hex characters. */
export function sha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/** Where a request came from, for the signing record. Read on the server, never sent by the phone. */
export async function requestMeta(): Promise<{ ip: string; userAgent: string }> {
  const h = await headers();
  // Vercel puts the visitor's IP first in x-forwarded-for.
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim().slice(0, 100);
  return { ip, userAgent: (h.get("user-agent") ?? "").slice(0, 400) };
}
