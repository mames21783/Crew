import "server-only";
import { readDb, requireBusiness } from "./data";
import { isDemoViewer } from "./demo-server";
import { adminClient } from "./supabase/admin";
import { nextChapter, tutorial, TUTORIAL_END, type Chapter, type Tutorial, type TutorialSaved } from "./tutorial";

/** Where this owner is in the tutorial. Null for the demo, Cuadrix support, or if it can't be read. */
export async function getTutorial(): Promise<Tutorial | null> {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return null;
  if (await isDemoViewer()) return null;
  const db = await readDb();
  const mine = (table: string) => db.from(table).select("id", { count: "exact", head: true }).eq("business_id", business.id);
  try {
    const [customers, crew, jobs, answered, paid, estimate, prefs] = await Promise.all([
      mine("customers").eq("archived", false),
      mine("crew_members").eq("active", true),
      mine("jobs"),
      mine("estimates").in("status", ["accepted", "declined"]),
      mine("invoices").eq("status", "paid"),
      db.from("estimates").select("id, status, total_cents, invoices (id, status, created_at)").eq("business_id", business.id)
        .order("created_at", { ascending: false }).limit(1).maybeSingle(),
      db.from("business_prefs").select("tutorial").eq("business_id", business.id).maybeSingle(),
    ]);
    const invoices = ((estimate.data?.invoices ?? []) as { id: string; status: string; created_at: string }[])
      .filter((i) => i.status !== "void").sort((a, b) => b.created_at.localeCompare(a.created_at));
    return tutorial({
      customers: customers.count ?? 0, crew: crew.count ?? 0, jobs: jobs.count ?? 0,
      answered: (answered.count ?? 0) > 0, paid: (paid.count ?? 0) > 0,
      estimate: estimate.data, invoice: invoices[0] ?? null,
    }, (prefs.data?.tutorial ?? {}) as TutorialSaved);
  } catch (error) {
    console.error("getTutorial failed", error);
    return null;
  }
}

/** Remembers something about the tutorial. Only for owners and office staff of this business. */
export async function saveTutorial(change: (now: TutorialSaved) => TutorialSaved) {
  const { business, role } = await requireBusiness();
  const db = adminClient();
  if (!db || (role !== "owner" && role !== "office")) return;
  const { data } = await db.from("business_prefs").select("tutorial").eq("business_id", business.id).maybeSingle();
  const { error } = await db.from("business_prefs").upsert({
    business_id: business.id, tutorial: change((data?.tutorial ?? {}) as TutorialSaved), updated_at: new Date().toISOString(),
  });
  if (error) console.error("saveTutorial failed", error.message);
}

/** Straight on to the next chapter, never back to Home in the middle. */
export async function afterChapter(done: Chapter): Promise<string> {
  const now = await getTutorial();
  return (now && nextChapter(now, done)?.href) || TUTORIAL_END;
}
