import { after, NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { getMembership } from "@/lib/data";
import { isDemoEmail } from "@/lib/demo";
import { siteOrigin } from "@/lib/origin";
import { brand } from "@/config/brand";
import { clean } from "@/lib/env";
import { sendWhatsApp } from "@/lib/whatsapp";
import { templateValue, waPhone } from "@/lib/whatsapp-rules";
import {
  DEMO_PROBLEM_DAILY_LIMIT, MAX_PROBLEM_IMAGE_BYTES, PROBLEM_DAILY_LIMIT,
  describeDevice, field, imageExtension, safePath, whoReported,
} from "@/lib/problem-rules";

export const maxDuration = 30;

const BUCKET = "problem-reports";

// Michael's WhatsApp, where a new report is announced. FOUNDER_WHATSAPP in Vercel
// overrides it; otherwise the support phone shown in the app.
const founderWhatsapp = waPhone(clean(process.env.FOUNDER_WHATSAPP, "FOUNDER_WHATSAPP") || brand.contactPhone);

type Problem = "notAllowed" | "notReady" | "tooMany" | "empty" | "other";
const fail = (problem: Problem, status: number) => NextResponse.json({ ok: false, problem }, { status });

/**
 * "Report a problem": a screenshot, the page, the device, the time and a note,
 * from anyone signed in to a business. Lands in Cuadrix HQ -> Problems.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return fail("notAllowed", 401);
  const email = (claims.claims.email as string | undefined) || "";
  const demo = isDemoEmail(email);
  const membership = await getMembership().catch(() => null);

  const db = adminClient();
  if (!db) return fail("notReady", 503);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("other", 400);
  }

  const note = String(form.get("note") ?? "").trim().slice(0, 4000);
  const screenshot = form.get("screenshot");
  const photo = form.get("photo");
  const hasImage = (f: FormDataEntryValue | null): f is File => f instanceof File && f.size > 0;
  if (!note && !hasImage(screenshot) && !hasImage(photo)) return fail("empty", 400);

  // A day's limit per person.
  const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count, error: countError } = await db.from("problem_reports").select("id", { count: "exact", head: true })
    .eq("reported_by", userId).gte("created_at", dayAgo);
  if (countError) {
    console.error("problem_reports not ready", countError.message);
    return fail("notReady", 503);
  }
  if ((count ?? 0) >= (demo ? DEMO_PROBLEM_DAILY_LIMIT : PROBLEM_DAILY_LIMIT)) return fail("tooMany", 429);

  const id = randomUUID();
  const folder = membership?.business.id ?? "no-business";
  const upload = async (file: FormDataEntryValue | null, name: string): Promise<string> => {
    if (!hasImage(file)) return "";
    const ext = imageExtension(file.type);
    if (!ext || file.size > MAX_PROBLEM_IMAGE_BYTES) return "";
    const path = `${folder}/${id}-${name}.${ext}`;
    const { error } = await db.storage.from(BUCKET).upload(path, await file.arrayBuffer(), { contentType: file.type, upsert: false });
    if (error) {
      console.error("problem screenshot upload failed", error.message);
      return "";
    }
    return path;
  };
  const [screenshotPath, photoPath] = await Promise.all([upload(screenshot, "screen"), upload(photo, "photo")]);

  const business = membership?.business;
  const role = membership?.role ?? "";
  // The founder in support mode reports as himself, not as the owner.
  const reporter = role === "support" ? "Cuadrix (support mode)" : field(business?.owner_name && role === "owner" ? business.owner_name : email || claims.claims.phone, 200);
  const userAgent = field(request.headers.get("user-agent"), 500);
  const screen = field(form.get("screen"), 60);
  const row = {
    id,
    business_id: business?.id ?? null,
    business_name: field(business?.name, 200),
    reported_by: userId,
    reporter,
    role,
    is_demo: demo,
    note,
    page_path: safePath(form.get("path")),
    page_title: field(form.get("title"), 200),
    user_agent: userAgent,
    device: field([describeDevice(userAgent), screen].filter(Boolean).join(" · "), 200),
    app_lang: field(form.get("lang"), 5),
    local_time: field(form.get("localTime"), 80),
    errors: String(form.get("errors") ?? "").slice(0, 4000),
    screenshot_path: screenshotPath,
    photo_path: photoPath,
  };
  const { error } = await db.from("problem_reports").insert(row);
  if (error) {
    console.error("problem report insert failed", error.message);
    return fail("other", 500);
  }

  // Tell Michael on WhatsApp, after the person already sees "Sent".
  // Not for demo visitors or Michael himself in support mode.
  const origin = await siteOrigin();
  if (!demo && role !== "support" && founderWhatsapp && origin.startsWith("https://")) {
    after(async () => {
      const values = {
        "1": templateValue(whoReported(reporter, row.business_name), "Someone", 200),
        "2": templateValue(row.page_path, "unknown", 200),
        "3": templateValue(note, screenshotPath ? "(screenshot only)" : "(no note)", 500),
        "4": `${origin}/founder/problems`,
      };
      let sent = await sendWhatsApp(founderWhatsapp, { template: "problem_report", lang: "en", values });
      // Until Meta approves the template, free text still works if Michael wrote to the number in the last 24 hours.
      if (!sent.ok && sent.problem === "template") {
        sent = await sendWhatsApp(founderWhatsapp, {
          text: `🐞 New problem report from ${values["1"]} on ${values["2"]}:\n\n${values["3"]}\n\n${values["4"]}`,
        });
      }
      if (sent.ok) await db.from("problem_reports").update({ whatsapp_sent: true }).eq("id", id);
    });
  }

  return NextResponse.json({ ok: true, id });
}
