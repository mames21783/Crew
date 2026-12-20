import { adminClient } from "@/lib/supabase/admin";
import { requestMeta } from "@/lib/esign/server";
import { customerDocPdf, docByToken, docEvents } from "@/lib/customer-docs";

/** The customer's copy of the signed document. */
export async function GET(_req: Request, { params }: RouteContext<"/s/[token]/pdf">) {
  const { token } = await params;
  const db = adminClient();
  const doc = db ? await docByToken(db, token) : null;
  if (!db || !doc || !doc.signed_at) return new Response("Not found", { status: 404 });
  const meta = await requestMeta();
  await db.from("customer_document_events").insert({ document_id: doc.id, business_id: doc.business_id, event: "downloaded", actor: "customer", ip: meta.ip, user_agent: meta.userAgent });
  const bytes = await customerDocPdf(doc, await docEvents(db, doc.id));
  return new Response(Buffer.from(bytes), {
    headers: { "content-type": "application/pdf", "content-disposition": `inline; filename="signed-${doc.id.slice(0, 8)}.pdf"`, "cache-control": "private, no-store" },
  });
}
