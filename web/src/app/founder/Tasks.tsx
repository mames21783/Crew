import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addTask, deleteTask, toggleTask } from "./actions";
import { daysAgoIso, shortDate } from "./ui";

type Task = { id: string; title: string; due_on: string | null; done_at: string | null; business_id: string | null; businesses: { name: string } | null };

/** The founder's to-do list. On the overview it shows everything; on an owner's page, just theirs. */
export async function Tasks({ db, businessId, back }: { db: SupabaseClient; businessId?: string; back: string }) {
  let q = db
    .from("founder_tasks")
    .select("id, title, due_on, done_at, business_id, businesses (name)")
    .order("done_at", { ascending: true, nullsFirst: true })
    .order("due_on", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(60);
  if (businessId) q = q.eq("business_id", businessId);
  const { data, error } = await q;
  if (error) return <p className="text-sm text-muted">To-dos appear after you run 0007_founder.sql.</p>;
  const weekAgo = daysAgoIso(7);
  const tasks = ((data ?? []) as unknown as Task[]).filter((t) => !t.done_at || t.done_at > weekAgo);
  const today = daysAgoIso(0).slice(0, 10);

  return (
    <div className="space-y-2">
      <form action={addTask} className="flex flex-wrap gap-2">
        <input type="hidden" name="$back" value={back} />
        {businessId && <input type="hidden" name="$business" value={businessId} />}
        <input name="title" required maxLength={300} placeholder="Add a to-do…" className="f-input min-w-0 flex-1" />
        <input name="due" type="date" className="f-input w-auto" aria-label="Due date" />
        <button className="f-btn">Add</button>
      </form>
      {tasks.length === 0 ? (
        <p className="text-sm text-muted">Nothing to do. 🎉</p>
      ) : (
        <ul className="divide-y divide-line">
          {tasks.map((t) => {
            const overdue = !t.done_at && t.due_on && t.due_on < today;
            return (
              <li key={t.id} className="flex items-start gap-2 py-2">
                <form action={toggleTask}>
                  <input type="hidden" name="$id" value={t.id} />
                  <input type="hidden" name="$back" value={back} />
                  <input type="hidden" name="done" value={t.done_at ? "0" : "1"} />
                  <button aria-label={t.done_at ? "Mark not done" : "Mark done"}
                    className={`mt-0.5 grid h-5 w-5 place-items-center rounded border text-xs ${t.done_at ? "border-brand bg-brand text-white" : "border-gray-400"}`}>
                    {t.done_at ? "✓" : ""}
                  </button>
                </form>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm ${t.done_at ? "text-muted line-through" : ""}`}>{t.title}</p>
                  <p className="text-xs text-muted">
                    {t.due_on && <span className={overdue ? "font-semibold text-red-700" : ""}>Due {shortDate(t.due_on + "T12:00:00Z")}</span>}
                    {!businessId && t.business_id && t.businesses && (
                      <>
                        {t.due_on && " · "}
                        <Link href={`/founder/owners/${t.business_id}`} className="text-brand">{t.businesses.name}</Link>
                      </>
                    )}
                  </p>
                </div>
                <form action={deleteTask}>
                  <input type="hidden" name="$id" value={t.id} />
                  <input type="hidden" name="$back" value={back} />
                  <button className="px-1 text-sm text-muted" aria-label="Delete">✕</button>
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
