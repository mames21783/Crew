import Link from "next/link";
import { requireFounder } from "@/lib/founder";
import { KeepList } from "../KeepList";
import { replyToTicket, setTicketStatus } from "../actions";
import { Notice, dateTime } from "../ui";

type Ticket = {
  id: string;
  business_id: string;
  body: string;
  status: string;
  reply: string;
  replied_at: string | null;
  created_at: string;
  businesses: { name: string; owner_name: string; phone: string; owner_language: string } | null;
};

const TABS = [
  { key: "open", label: "Waiting" },
  { key: "answered", label: "Answered" },
  { key: "closed", label: "Closed" },
];

export default async function SupportPage({ searchParams }: PageProps<"/founder/support">) {
  const { db } = await requireFounder();
  if (!db) return null;
  const { status: raw } = await searchParams;
  const status = TABS.some((t) => t.key === raw) ? (raw as string) : "open";
  const { data, error } = await db
    .from("support_tickets")
    .select("id, business_id, body, status, reply, replied_at, created_at, businesses (name, owner_name, phone, owner_language)")
    .eq("status", status)
    .order("created_at", { ascending: status !== "open" ? false : true })
    .limit(200);
  const tickets = (data ?? []) as unknown as Ticket[];

  return (
    <main className="space-y-4">
      <div className="flex gap-1.5">
        {TABS.map((t) => (
          <Link key={t.key} href={`/founder/support?status=${t.key}`}
            className={`rounded-full px-3 py-1 text-sm font-semibold ${t.key === status ? "bg-ink text-white" : "bg-white text-ink"}`}>
            {t.label}
          </Link>
        ))}
      </div>
      {error && <Notice>Support messages appear after you run 0007_founder.sql in Supabase.</Notice>}
      <p className="text-xs text-muted">
        Owners write from Settings → Help in the app. Your reply shows up there and on their home screen. Reply in their language.
      </p>
      {tickets.length === 0 ? (
        <p className="card text-sm text-muted">{status === "open" ? "No one is waiting. 🎉" : "Nothing here."}</p>
      ) : (
        <KeepList key={status} items={tickets.map((t) => ({
          id: t.id, className: "card space-y-2", node: (
            <>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <Link href={`/founder/owners/${t.business_id}`} className="font-bold text-brand">{t.businesses?.name ?? "Deleted business"}</Link>
                <span className="text-xs text-muted">
                  {t.businesses?.owner_name} · {dateTime(t.created_at)} · speaks {t.businesses?.owner_language === "en" ? "English" : "Spanish"}
                </span>
              </div>
              <p className="text-sm whitespace-pre-wrap">{t.body}</p>
              {t.reply && (
                <p className="rounded-lg bg-brand-light p-2.5 text-sm whitespace-pre-wrap">
                  <span className="block text-xs font-semibold text-brand-dark">You · {dateTime(t.replied_at)}</span>
                  {t.reply}
                </p>
              )}
              <form action={replyToTicket} className="space-y-2">
                <input type="hidden" name="$id" value={t.id} />
                <textarea name="reply" required rows={3} maxLength={4000} defaultValue={t.reply} className="f-input"
                  placeholder={t.businesses?.owner_language === "en" ? "Your answer…" : "Tu respuesta…"} />
                <div className="flex flex-wrap gap-2">
                  <button className="f-btn">{t.reply ? "Update reply" : "Send reply"}</button>
                  {t.status !== "closed" ? (
                    <button formAction={setTicketStatus} formNoValidate name="status" value="closed" className="f-btn-light">Close</button>
                  ) : (
                    <button formAction={setTicketStatus} formNoValidate name="status" value="open" className="f-btn-light">Reopen</button>
                  )}
                </div>
              </form>
            </>
          ),
        }))} />
      )}
    </main>
  );
}
