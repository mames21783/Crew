import { getViewer } from "@/lib/data";
import { requireFounder } from "@/lib/founder";
import { requestMeta } from "@/lib/esign/server";
import { loadAgreementEvents, pilotAgreementPdf, type PilotAgreementRow } from "@/lib/pilot-agreement";

export async function GET(_req: Request, { params }: RouteContext<"/founder/agreements/[id]/pdf">) {
  const { db } = await requireFounder();
  const { id } = await params;
  if (!db || !/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const { data } = await db.from("cuadrix_agreements").select("*").eq("id", id).maybeSingle();
  if (!data) return new Response("Not found", { status: 404 });
  const row = data as PilotAgreementRow;
  const [viewer, meta] = await Promise.all([getViewer(), requestMeta()]);
  await db.from("cuadrix_agreement_events").insert({
    agreement_id: row.id, business_id: row.business_id, event: "downloaded", actor: "cuadrix",
    email: viewer.email ?? "", ip: meta.ip, user_agent: meta.userAgent,
  });
  const bytes = await pilotAgreementPdf(row, await loadAgreementEvents(db, row.id));
  const safeName = row.business_name.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "owner";
  return new Response(Buffer.from(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="cuadrix-agreement-${safeName}.pdf"`,
      "cache-control": "private, no-store",
    },
  });
}
