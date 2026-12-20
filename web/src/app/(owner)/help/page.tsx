import { readDb, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/PageHeader";
import { sendSupportMessage } from "./actions";
import { formatDayTime } from "@/lib/dates";

type Ticket = { id: string; body: string; status: string; reply: string; replied_at: string | null; created_at: string };

export default async function HelpPage({ searchParams }: PageProps<"/help">) {
  const { business } = await requireBusiness();
  const { t, lang } = await getT();
  const { sent } = await searchParams;
  const supabase = await readDb();
  const { data, error } = await supabase
    .from("support_tickets")
    .select("id, body, status, reply, replied_at, created_at")
    .eq("business_id", business.id)
    .order("created_at", { ascending: false })
    .limit(50);
  const ready = !error;
  const { data: visits } = await supabase
    .from("support_access_log")
    .select("id, path, created_at")
    .eq("business_id", business.id)
    .order("created_at", { ascending: false })
    .limit(30);
  const tickets = (data ?? []) as Ticket[];
  // "Report a problem" (the ❓ button). Nothing shows before 0028 is run.
  const { data: problemRows } = await supabase
    .from("problem_reports")
    .select("id, note, status, reply, page_path, created_at")
    .eq("business_id", business.id)
    .order("created_at", { ascending: false })
    .limit(30);
  const problems = (problemRows ?? []) as { id: string; note: string; status: string; reply: string; page_path: string; created_at: string }[];
  const problemStatus: Record<string, string> = {
    new: t.problemStatusNew, fixing: t.problemStatusFixing, fixed: t.problemStatusFixed, wont_fix: t.problemStatusWontFix,
  };
  const when = (iso: string) =>
    formatDayTime(iso, lang);

  return (
    <main className="pb-6">
      <PageHeader title={t.helpTitle} backHref="/settings" backLabel={t.back} />
      <div className="space-y-4 px-4">
        {!ready ? (
          <p className="card text-sm text-muted">{t.helpNotReady}</p>
        ) : (
          <>
            <form action={sendSupportMessage} className="card">
              <p className="text-sm text-gray-700">{t.helpIntro}</p>
              <textarea name="body" required maxLength={4000} rows={4} placeholder={t.helpPlaceholder} className="field-input mt-3" />
              <button className="btn-primary mt-3">{t.helpSend}</button>
              {sent === "1" && <p role="status" className="mt-2 text-sm font-medium text-brand-dark">✓ {t.helpSent}</p>}
              {sent === "demo" && <p role="status" className="mt-2 text-sm font-medium text-amber-800">🧪 {t.demoHelpNote}</p>}
              {sent === "error" && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{t.errorGeneric}</p>}
            </form>

            {tickets.length === 0 ? (
              <p className="text-center text-sm text-muted">{t.helpNone}</p>
            ) : (
              <ul className="space-y-3">
                {tickets.map((ticket) => (
                  <li key={ticket.id} className="card space-y-2">
                    <div>
                      <p className="text-xs font-semibold text-muted">{t.helpYou} · {when(ticket.created_at)}</p>
                      <p className="text-sm whitespace-pre-wrap">{ticket.body}</p>
                    </div>
                    {ticket.reply ? (
                      <div className="rounded-xl bg-brand-light p-3">
                        <p className="text-xs font-semibold text-brand-dark">
                          {t.helpCuadrix}{ticket.replied_at ? ` · ${when(ticket.replied_at)}` : ""}
                        </p>
                        <p className="text-sm whitespace-pre-wrap text-ink">{ticket.reply}</p>
                      </div>
                    ) : (
                      <p className="text-xs font-medium text-amber-700">⏳ {t.helpWaiting}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        {problems.length > 0 && (
          <section data-testid="help-problems">
            <h2 className="section-title">🐞 {t.problemListTitle}</h2>
            <ul className="space-y-2.5">
              {problems.map((p) => (
                <li key={p.id} className="card space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${p.status === "fixed" ? "bg-brand text-white" : p.status === "fixing" ? "bg-amber-100 text-amber-900" : "bg-gray-100 text-ink"}`}>
                      {p.status === "fixed" ? "✓ " : ""}{problemStatus[p.status] ?? p.status}
                    </span>
                    <span className="text-xs text-muted">{when(p.created_at)}</span>
                  </div>
                  <p className="text-sm whitespace-pre-wrap">{p.note || t.problemNoNote}</p>
                  {p.reply && (
                    <p className="rounded-xl bg-brand-light p-2.5 text-sm whitespace-pre-wrap">
                      <span className="block text-xs font-semibold text-brand-dark">{t.helpCuadrix}</span>
                      {p.reply}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="card">
          <h2 className="font-bold">{t.supportLogTitle}</h2>
          <p className="mt-1 text-xs text-muted">{t.supportLogIntro}</p>
          {(visits ?? []).length === 0 ? (
            <p className="mt-2 text-sm text-muted">{t.supportLogNone}</p>
          ) : (
            <ul className="mt-2 divide-y divide-line text-sm">
              {(visits as { id: number; path: string; created_at: string }[]).map((v) => (
                <li key={v.id} className="flex gap-2 py-1.5">
                  <span className="shrink-0 text-xs text-muted">{when(v.created_at)}</span>
                  <span className="min-w-0 break-words">{v.path}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
