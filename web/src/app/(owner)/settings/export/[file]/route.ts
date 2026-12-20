import { getMembership, readDb } from "@/lib/data";
import { customersCsv, expensesCsv, invoicesCsv, paymentsCsv, yearRange, type QbInvoice } from "@/lib/qb-export";
import { todayIso } from "@/lib/schedule";

const FILES = ["customers", "invoices", "payments", "expenses"] as const;
type File = (typeof FILES)[number];
const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);
const INVOICE_FIELDS = "number, title, kind, created_at, sent_at, total_cents, tax_cents, status, paid_at, paid_method, stripe_fee_cents, platform_fee_cents, customers (name)";

/** A QuickBooks/accountant file (CSV): customers, or a year's invoices, payments or expenses. */
export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }) {
  const membership = await getMembership();
  if (!membership || (membership.role !== "owner" && membership.role !== "office")) return new Response("Not allowed", { status: 403 });
  const { file } = await params;
  if (!(FILES as readonly string[]).includes(file)) return new Response("Not found", { status: 404 });
  const thisYear = Number(todayIso().slice(0, 4));
  const asked = Number(new URL(request.url).searchParams.get("year"));
  const year = asked >= 2024 && asked <= thisYear ? asked : thisYear;
  const range = yearRange(year);
  const db = await readDb();
  const businessId = membership.business.id;
  let csv = "";

  const invoices = async (column: "created_at" | "paid_at") => {
    const { data, error } = await db.from("invoices").select(INVOICE_FIELDS).eq("business_id", businessId)
      .gte(column, range.from).lt(column, range.to).order("number").limit(10000);
    if (error) throw error;
    return ((data ?? []) as unknown as (Omit<QbInvoice, "customer"> & { customers: { name: string } | { name: string }[] | null })[])
      .map(({ customers, ...i }) => ({ ...i, total_cents: Number(i.total_cents), tax_cents: Number(i.tax_cents), platform_fee_cents: Number(i.platform_fee_cents ?? 0),
        stripe_fee_cents: i.stripe_fee_cents == null ? null : Number(i.stripe_fee_cents), customer: one(customers)?.name ?? "" }));
  };

  switch (file as File) {
    case "customers": {
      const { data, error } = await db.from("customers").select("name, email, phone, address, source, created_at")
        .eq("business_id", businessId).eq("archived", false).order("name").limit(20000);
      if (error) throw error;
      csv = customersCsv(data ?? []);
      break;
    }
    case "invoices":
      csv = invoicesCsv(await invoices("created_at"));
      break;
    case "payments":
      csv = paymentsCsv(await invoices("paid_at"));
      break;
    case "expenses": {
      const { data, error } = await db.from("expenses").select("spent_on, vendor, category, amount_cents, note, jobs (title)")
        .eq("business_id", businessId).gte("spent_on", range.fromDay).lte("spent_on", range.toDay).limit(20000);
      // Before 0023 there are no expenses yet: an empty file.
      csv = expensesCsv(error ? [] : (data ?? []).map((e) => ({
        spent_on: e.spent_on as string, vendor: e.vendor as string, category: e.category as string, amount_cents: Number(e.amount_cents),
        note: e.note as string, job: one(e.jobs as { title: string } | { title: string }[] | null)?.title ?? "",
      })));
      break;
    }
  }
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="cuadrix-${file}${file === "customers" ? "" : `-${year}`}.csv"`,
      "cache-control": "no-store",
    },
  });
}
