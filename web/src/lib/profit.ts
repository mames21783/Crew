// Profit per job: what it was sold for, minus what was spent on it and the
// crew's hours. Pure, so it can be tested.
import { typedNumber } from "./money.ts";

export const EXPENSE_CATEGORIES = ["materials", "gas", "tools", "equipment", "dump", "subcontractor", "permits", "other"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export function isExpenseCategory(v: unknown): v is ExpenseCategory {
  return typeof v === "string" && (EXPENSE_CATEGORIES as readonly string[]).includes(v);
}

export type JobProfit = {
  priceCents: number;
  expensesCents: number;
  laborCents: number;
  costCents: number;
  profitCents: number;
  /** Profit as a share of the price (0.32 = 32%), or null with no price. */
  margin: number | null;
  /** "good" 25%+, "thin" 0-25%, "loss" below 0, "unknown" with no price. */
  health: "good" | "thin" | "loss" | "unknown";
};

export function jobProfit(priceCents: number, expensesCents: number, laborCents: number): JobProfit {
  const costCents = expensesCents + laborCents;
  const profitCents = priceCents - costCents;
  const margin = priceCents > 0 ? profitCents / priceCents : null;
  const health = margin === null ? "unknown" : margin < 0 ? "loss" : margin < 0.25 ? "thin" : "good";
  return { priceCents, expensesCents, laborCents, costCents, profitCents, margin, health };
}

/** Dollars typed by a person ("$1,234.50") to cents, or 0 when it isn't a positive amount. */
export function dollarsToCents(text: string | number | null | undefined): number {
  const n = Math.round(typedNumber(String(text ?? "")) * 100);
  return Number.isFinite(n) && n > 0 ? n : 0;
}
