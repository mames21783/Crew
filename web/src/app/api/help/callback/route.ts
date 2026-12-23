import { after, NextResponse, type NextRequest } from "next/server";
import { getMembership, getViewer } from "@/lib/data";
import { callbackText, readCallback } from "@/lib/callback-rules";
import { isDemoEmail } from "@/lib/demo";
import { alertHelp } from "@/lib/help-alert";
import { siteOrigin } from "@/lib/origin";
import { formatPhone } from "@/lib/phone";
import { whoReported } from "@/lib/problem-rules";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 30;

async function signedIn(): Promise<string | null> {
  const { data } = await (await createClient()).auth.getClaims();
  return data?.claims?.sub ?? null;
}

/** The number Cuadrix has for the person asking, to fill in the box. */
export async function GET() {
  if (!(await signedIn())) return new NextResponse(null, { status: 401 });
  const [viewer, membership] = await Promise.all([getViewer(), getMembership().catch(() => null)]);
  const own = membership?.role === "support" ? "" : viewer.phone || (membership?.role === "owner" ? membership.business.phone : "") || "";
  return NextResponse.json({ phone: own ? formatPhone(own) : "" });
}

/** "Call me back" added to a request that already went to a person. */
export async function POST(request: NextRequest) {
  const userId = await signedIn();
  if (!userId) return new NextResponse(null, { status: 401 });
  const body = (await request.json().catch(() => null)) as { request?: unknown; phone?: unknown; time?: unknown } | null;
  const callback = readCallback(body?.phone, body?.time);
  const id = body?.request;
  if (!callback || typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ ok: false, problem: "phone" }, { status: 400 });
  const db = adminClient();
  if (!db) return NextResponse.json({ ok: false }, { status: 503 });
  const { data, error } = await db.from("problem_reports").update({ callback_phone: callback.phone, callback_time: callback.time })
    .eq("id", id).eq("reported_by", userId).eq("callback_phone", "").select("reporter, business_name, role, page_path, note, summary").maybeSingle();
  if (error || !data) {
    if (error) console.error("callback not saved", error.message);
    return NextResponse.json({ ok: false }, { status: error ? 500 : 404 });
  }
  const origin = await siteOrigin();
  const viewer = await getViewer();
  if (!isDemoEmail(viewer.email) && data.role !== "support") {
    after(async () => {
      const who = whoReported(data.reporter, data.business_name);
      const call = callbackText(callback.phone, callback.time);
      const about = data.summary || data.note || "(picture only)";
      await alertHelp({
        origin, who, page: data.page_path, text: `Call back ${call}. ${about}`,
        email: { subject: `Help: call back ${who}`, text: `${who} asked for a call back: ${call}\n\nAbout:\n${about}\n\nEverything known so far:\n${origin}/founder/problems` },
      });
    });
  }
  return NextResponse.json({ ok: true });
}
