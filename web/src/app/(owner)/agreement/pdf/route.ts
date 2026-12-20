import { getViewer, readDb, requireBusiness } from "@/lib/data";
import { requestMeta } from "@/lib/esign/server";
import { adminClient } from "@/lib/supabase/admin";
import { loadAgreementEvents, loadPilotAgreement, pilotAgreementPdf } from "@/lib/pilot-agreement";

/** The owner's signed pilot agreement as a PDF. */
export async function GET() {
  const { business, role } = await requireBusiness();
  const db = await readDb();
  const row = await loadPilotAgreement(db, business.id);
  if (!row || row === "missing") return new Response("Not found", { status: 404 });
  const admin = adminClient();
  if (admin && role !== "support") {
    const [viewer, meta] = await Promise.all([getViewer(), requestMeta()]);
    await admin.from("cuadrix_agreement_events").insert({
      agreement_id: row.id, business_id: business.id, event: "downloaded", actor: "owner",
      email: viewer.email ?? viewer.phone ?? "", ip: meta.ip, user_agent: meta.userAgent,
    });
  }
  const events = await loadAgreementEvents(db, row.id);
  const bytes = await pilotAgreementPdf(row, events);
  const file = `cuadrix-${row.language === "es" ? "acuerdo" : "agreement"}-${row.start_date}.pdf`;
  return new Response(Buffer.from(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${file}"`,
      "cache-control": "private, no-store",
    },
  });
}
