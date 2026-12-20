import { readDb, requireBusiness } from "@/lib/data";
import { requestMeta } from "@/lib/esign/server";
import { adminClient } from "@/lib/supabase/admin";
import { customerDocPdf, DOC_FIELDS, docEvents, toDoc } from "@/lib/customer-docs";

export async function GET(_req: Request, { params }: RouteContext<"/documents/[id]/pdf">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const { business, role } = await requireBusiness();
  const db = await readDb();
  const { data } = await db.from("customer_documents").select(DOC_FIELDS).eq("id", id).eq("business_id", business.id).maybeSingle();
  if (!data) return new Response("Not found", { status: 404 });
  const doc = toDoc(data);
  const admin = adminClient();
  if (admin && role !== "support") {
    const meta = await requestMeta();
    await admin.from("customer_document_events").insert({
      document_id: doc.id, business_id: business.id, event: "downloaded", actor: "owner", ip: meta.ip, user_agent: meta.userAgent,
    });
  }
  const bytes = await customerDocPdf(doc, await docEvents(db, doc.id));
  return new Response(Buffer.from(bytes), {
    headers: { "content-type": "application/pdf", "content-disposition": `inline; filename="signed-${doc.id.slice(0, 8)}.pdf"`, "cache-control": "private, no-store" },
  });
}
