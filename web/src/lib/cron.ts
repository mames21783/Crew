import "server-only";
import { timingSafeEqual } from "node:crypto";
import { clean } from "@/lib/env";

// Vercel runs the jobs in web/vercel.json and sends "Authorization: Bearer <CRON_SECRET>".
// Vercel -> Settings -> Environment Variables: CRON_SECRET (any long random text).
const secret = clean(process.env.CRON_SECRET, "CRON_SECRET");

/** True when the request comes from Vercel's scheduler (or the click-through test, which knows the secret). */
export function cronAllowed(request: Request): boolean {
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
