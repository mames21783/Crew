// Files for QuickBooks Online (and any accountant): customers, invoices,
// payments and expenses as CSV. Pure, so it can be tested. QuickBooks lets you
// match each column on import, so the headers use its own names where it has them.

import { BUSINESS_TIME_ZONE } from "./dates.ts";
import { nyToIso } from "./hours.ts";

const cell = (v: string | number) => {
  const s = String(v ?? "");
  // Quotes when needed; a leading = + - @ is quoted too so a spreadsheet never runs it as a formula.
  if (/^[=+\-@]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) return `"'${s.replace(/"/g, '""')}"`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const toCsv = (rows: (string | number)[][]) => rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";

/** MM/DD/YYYY, the US QuickBooks date format, as a New York day. */
export function qbDate(iso: string | null): string {
  if (!iso) return "";
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00Z`) : new Date(iso);
  return d.toLocaleDateString("en-US", { timeZone: BUSINESS_TIME_ZONE, month: "2-digit", day: "2-digit", year: "numeric" });
}
const dollars = (cents: number) => (cents / 100).toFixed(2);

export type QbCustomer = { name: string; email: string; phone: string; address: string; source?: string; created_at: string };
export function customersCsv(rows: QbCustomer[]): string {
  return toCsv([["Name", "Email", "Phone", "Street", "Source", "Customer since"],
    ...rows.map((c) => [c.name, c.email, c.phone, c.address, c.source ?? "", qbDate(c.created_at)])]);
}

export type QbInvoice = {
  number: number; customer: string; title: string; kind: "full" | "deposit" | "balance";
  created_at: string; sent_at: string | null; total_cents: number; tax_cents: number; status: string;
  paid_at: string | null; paid_method: string | null; stripe_fee_cents: number | null; platform_fee_cents: number;
};
const KIND = { full: "", deposit: "Deposit: ", balance: "Balance: " } as const;

/**
 * One line per invoice: QuickBooks needs Invoice no, Customer, Invoice date, Due date
 * and Item amount. Item amount is before tax; the tax is its own column. Void invoices are left out.
 */
export function invoicesCsv(rows: QbInvoice[]): string {
  return toCsv([["Invoice no", "Customer", "Invoice date", "Due date", "Item(Product/Service)", "Item description", "Item amount", "Sales tax", "Total", "Status"],
    ...rows.filter((i) => i.status !== "void").map((i) => {
      const date = qbDate(i.sent_at ?? i.created_at);
      return [i.number, i.customer, date, date, "Services", `${KIND[i.kind] ?? ""}${i.title}`.trim(), dollars(i.total_cents - i.tax_cents), dollars(i.tax_cents), dollars(i.total_cents), i.status];
    })]);
}

const METHOD: Record<string, string> = { card: "Card", bank: "Bank (ACH)", cash: "Cash", check: "Check", zelle: "Zelle", venmo: "Venmo", other: "Other" };

/** Money that came in: paid invoices, with card fees so the accountant can book net deposits. */
export function paymentsCsv(rows: QbInvoice[]): string {
  return toCsv([["Payment date", "Customer", "Invoice no", "Amount", "Payment method", "Card/bank fee (Stripe)", "Cuadrix fee", "Paid through Cuadrix"],
    ...rows.filter((i) => i.status === "paid" && i.paid_at).sort((a, b) => a.paid_at!.localeCompare(b.paid_at!)).map((i) => [
      qbDate(i.paid_at), i.customer, i.number, dollars(i.total_cents), METHOD[i.paid_method ?? "other"] ?? "Other",
      dollars(i.stripe_fee_cents ?? 0), dollars(i.platform_fee_cents), i.paid_method === "card" || i.paid_method === "bank" ? "Yes" : "No (recorded)",
    ])]);
}

export type QbExpense = { spent_on: string; vendor: string; category: string; amount_cents: number; note: string; job: string };
const CATEGORY: Record<string, string> = {
  materials: "Supplies & Materials", gas: "Car & Truck: Gas", tools: "Tools", equipment: "Equipment Rental",
  dump: "Dump Fees", subcontractor: "Contract Labor", permits: "Taxes & Licenses", other: "Other Expenses",
};

/**
 * Expenses in QuickBooks' bank-upload format (Date, Description, Amount; spending is negative),
 * plus the category and job, which QuickBooks skips and an accountant reads.
 */
export function expensesCsv(rows: QbExpense[]): string {
  return toCsv([["Date", "Description", "Amount", "Category", "Job"],
    ...[...rows].sort((a, b) => a.spent_on.localeCompare(b.spent_on)).map((e) => [
      qbDate(e.spent_on), [e.vendor || CATEGORY[e.category] || "Expense", e.note].filter(Boolean).join(" - "),
      dollars(-e.amount_cents), CATEGORY[e.category] ?? "Other Expenses", e.job,
    ])]);
}

/** The year's range as ISO instants, New York time. */
export function yearRange(year: number): { from: string; to: string; fromDay: string; toDay: string } {
  return { from: nyToIso(`${year}-01-01`, "00:00"), to: nyToIso(`${year + 1}-01-01`, "00:00"), fromDay: `${year}-01-01`, toDay: `${year}-12-31` };
}
