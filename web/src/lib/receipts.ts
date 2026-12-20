import "server-only";
import { randomBytes } from "node:crypto";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { AI_MODEL, ai, aiConfigured } from "./ai";
import { logAiUsage } from "./usage";
import { adminClient } from "./supabase/admin";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "./profit";

export const RECEIPT_BUCKET = "receipts";
const MAX_BYTES = 1_800_000;

const ReceiptSchema = z.object({
  is_receipt: z.boolean(),
  vendor: z.string(),
  total_dollars: z.number(),
  date: z.string(),
  category: z.enum(EXPENSE_CATEGORIES),
});

const RECEIPT_SYSTEM = `You read photos of purchase receipts for a small trade business (painting, landscaping, construction, cleaning and similar).

Return:
- is_receipt: false if the photo is not a receipt or invoice.
- vendor: the store or company name, short (e.g. "Home Depot", "Shell", "Sherwin-Williams"). Empty if unreadable.
- total_dollars: the final amount paid, tax included. 0 if unreadable. Never guess a number you can't read.
- date: the purchase date as YYYY-MM-DD, or empty if unreadable.
- category: materials (paint, lumber, supplies, hardware), gas (fuel), tools, equipment (rentals), dump (dump or disposal fees), subcontractor, permits, or other.`;

export type ReceiptRead = { vendor: string; amountDollars: string; date: string; category: ExpenseCategory | ""; read: boolean };

/** True for a receipt path inside this business's own folder. */
export function ownReceiptPath(path: string, businessId: string): boolean {
  return /^[0-9a-f-]{36}\/[0-9a-f]{32}\.jpg$/.test(path) && path.startsWith(`${businessId}/`);
}

/** Saves the (already shrunk) photo in the private bucket. Returns its path, or null. */
export async function storeReceipt(businessId: string, file: File): Promise<string | null> {
  const db = adminClient();
  if (!db || file.size === 0 || file.size > MAX_BYTES || file.type !== "image/jpeg") return null;
  const path = `${businessId}/${randomBytes(16).toString("hex")}.jpg`;
  const { error } = await db.storage.from(RECEIPT_BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: "image/jpeg" });
  if (error) {
    console.error("storeReceipt failed", error.message);
    return null;
  }
  return path;
}

/** Reads store, total, date and kind of expense from the photo. Empty fields when it can't. */
export async function readReceipt(businessId: string, file: File): Promise<ReceiptRead> {
  const empty: ReceiptRead = { vendor: "", amountDollars: "", date: "", category: "", read: false };
  if (!aiConfigured) return empty;
  try {
    const data = Buffer.from(await file.arrayBuffer()).toString("base64");
    const res = await ai().beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 1000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: zodOutputFormat(ReceiptSchema) },
      system: [{ type: "text", text: RECEIPT_SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: [
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data } },
        { type: "text", text: "Read this receipt." },
      ] }],
    });
    await logAiUsage(businessId, "ai_other", res.usage);
    const out = res.parsed_output;
    if (!out || !out.is_receipt) return empty;
    return {
      vendor: out.vendor.slice(0, 120),
      amountDollars: out.total_dollars > 0 ? out.total_dollars.toFixed(2) : "",
      date: /^\d{4}-\d{2}-\d{2}$/.test(out.date) ? out.date : "",
      category: out.category,
      read: true,
    };
  } catch (error) {
    console.error("readReceipt failed", error);
    return empty;
  }
}

/** A link to see a receipt photo for 10 minutes. */
export async function receiptUrl(path: string | null): Promise<string | null> {
  const db = adminClient();
  if (!path || !db) return null;
  const { data } = await db.storage.from(RECEIPT_BUCKET).createSignedUrl(path, 600);
  return data?.signedUrl ?? null;
}
