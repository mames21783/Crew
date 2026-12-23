import Link from "next/link";
import { requireFounder } from "@/lib/founder";
import { KeepList } from "../KeepList";
import { updateProblem } from "../actions";
import { callbackText } from "@/lib/callback-rules";
import { fixFor } from "@/lib/fix-rules";
import { recentPulls } from "@/lib/fixes";
import { formatPhone } from "@/lib/phone";
import { Notice, dateTime } from "../ui";

// Everything sent with the Help button in the app, oldest new one first, so Michael can
// work down the list. Screenshots are private: signed links that last an hour.

type Report = {
  id: string;
  business_id: string | null;
  business_name: string;
  reporter: string;
  role: string;
  is_demo: boolean;
  note: string;
  // Added by 0057; missing until it runs.
  summary?: string;
  kind?: string;
  // Added by 0058.
  helper_talk?: string;
  // Added by 0059.
  callback_phone?: string;
  callback_time?: string;
  // Added by 0060.
  from_phone?: string;
  reply_en?: string;
  told_by?: string;
  reopened?: boolean;
  page_path: string;
  page_title: string;
  device: string;
  user_agent: string;
  app_lang: string;
  local_time: string;
  errors: string;
  screenshot_path: string;
  photo_path: string;
  status: string;
  reply: string;
  whatsapp_sent: boolean;
  created_at: string;
};

const TABS = [
  { key: "new", label: "New" },
  { key: "fixing", label: "Working on it" },
  { key: "fixed", label: "Done" },
  { key: "wont_fix", label: "Not a bug" },
  { key: "all", label: "All" },
];

const STATUS_BUTTONS = [
  { key: "fixing", label: "🔧 Working on it" },
  { key: "fixed", label: "✅ Done" },
  { key: "wont_fix", label: "Not a bug" },
  { key: "new", label: "Back to New" },
];

const KIND: Record<string, string> = { problem: "🐞 Problem", question: "❓ Question", other: "💬 Other" };

const BADGE: Record<string, string> = {
  new: "bg-red-600 text-white",
  fixing: "bg-amber-500 text-white",
  fixed: "bg-brand text-white",
  wont_fix: "bg-gray-300 text-ink",
};

export default async function ProblemsPage({ searchParams }: PageProps<"/founder/problems">) {
  const { db } = await requireFounder();
  if (!db) return null;
  const { status: raw } = await searchParams;
  const status = TABS.some((t) => t.key === raw) ? (raw as string) : "new";
  let query = db
    .from("problem_reports")
    .select("*")
    .order("created_at", { ascending: status === "new" || status === "fixing" })
    .limit(200);
  if (status !== "all") query = query.eq("status", status);
  const { data, error } = await query;
  const reports = (data ?? []) as Report[];

  const pulls = reports.length ? await recentPulls() : [];

  // One signed link per picture, all at once.
  const paths = reports.flatMap((r) => [r.screenshot_path, r.photo_path]).filter(Boolean);
  const links = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await db.storage.from("problem-reports").createSignedUrls(paths, 3600);
    for (const s of signed ?? []) if (s.path && s.signedUrl) links.set(s.path, s.signedUrl);
  }

  return (
    <main className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <Link key={t.key} href={`/founder/problems?status=${t.key}`}
            className={`rounded-full px-3 py-1 text-sm font-semibold ${t.key === status ? "bg-ink text-white" : "bg-white text-ink"}`}>
            {t.label}
          </Link>
        ))}
      </div>
      {error && <Notice>Help requests appear after you run 0035_problem_reports.sql in Supabase.</Notice>}
      <p className="text-xs text-muted">
        From the Help button in the app, and from messages left on the Cuadrix number. The summary is written for you in English; their own words are under it. Write your answer in English: they get it in their language by WhatsApp or text, by email, and in Help. Done on a problem tells them it&apos;s fixed. Times are New York time.
      </p>
      {reports.length === 0 ? (
        <p className="card text-sm text-muted">{status === "new" ? "No new requests. 🎉" : "Nothing here."}</p>
      ) : (
        <KeepList key={status} testId="problem-list" items={reports.map((r) => {
            const shot = links.get(r.screenshot_path);
            const photo = links.get(r.photo_path);
            const fix = fixFor(r.id, pulls);
            return {
              id: r.id, testId: "problem-item", className: "card space-y-2.5", node: (
              <>
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${BADGE[r.status] ?? ""}`}>{TABS.find((t) => t.key === r.status)?.label ?? r.status}</span>
                  {r.kind && KIND[r.kind] && <span className="text-[13px] font-bold">{KIND[r.kind]}</span>}
                  {r.business_id ? (
                    <Link href={`/founder/owners/${r.business_id}`} className="font-bold text-brand">{r.business_name || "Business"}</Link>
                  ) : (
                    <span className="font-bold">{r.business_name || "No business"}</span>
                  )}
                  {r.reopened && r.status !== "fixed" && <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-800">Still needs help after our answer</span>}
                  {r.is_demo && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">demo</span>}
                  <span className="text-xs text-muted">
                    {r.reporter}{r.role ? ` · ${r.role}` : ""} · {dateTime(r.created_at)}{r.whatsapp_sent ? " · 📲 WhatsApp sent" : ""}
                  </span>
                </div>

                <div className="lg:flex lg:gap-4">
                  <div className="min-w-0 flex-1 space-y-2">
                    {r.callback_phone && (
                      <a href={`tel:${r.callback_phone}`} data-testid="call-back" className="block rounded-xl bg-amber-100 px-3 py-2.5 text-[15px] font-bold text-amber-900">
                        📞 Call back {callbackText(r.callback_phone, r.callback_time ?? "")}
                      </a>
                    )}
                    {fix && (
                      <div data-testid="known-fix" className="rounded-xl bg-brand-light p-3 text-sm">
                        <p className="font-bold text-brand-dark">{fix.state === "live" ? "✅ Fixed" : "🔧 A fix is ready for you to merge"}: {fix.title}</p>
                        {fix.cause && <p className="mt-1 whitespace-pre-wrap">What was wrong: {fix.cause}</p>}
                        <a href={fix.url} target="_blank" rel="noopener" className="mt-1 inline-block font-semibold text-brand">Open the fix ›</a>
                      </div>
                    )}
                    {r.summary && <p data-testid="help-summary" className="text-[16px] font-semibold whitespace-pre-wrap">{r.summary}</p>}
                    <div className={r.summary ? "rounded-xl bg-page p-2.5" : ""}>
                      {r.summary && <p className="text-xs font-semibold text-muted">Their own words</p>}
                      <p className="text-[15px] whitespace-pre-wrap">{r.note || <span className="text-muted">{r.from_phone ? "(a phone message)" : "(no words, picture only)"}</span>}</p>
                    </div>
                    {r.helper_talk && (
                      <details className="text-sm" data-testid="helper-talk">
                        <summary className="cursor-pointer font-semibold text-brand">What Lupe told them first</summary>
                        <p className="mt-1 rounded-xl bg-page p-2.5 whitespace-pre-wrap">{r.helper_talk}</p>
                      </details>
                    )}
                    <dl className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-xs">
                      <dt className="text-muted">Screen</dt>
                      <dd className="break-words font-mono">{r.page_path || "—"}{r.page_title ? <span className="font-sans text-muted"> · {r.page_title}</span> : null}</dd>
                      {r.from_phone && <><dt className="text-muted">Called from</dt><dd><a href={`tel:${r.from_phone}`} className="font-semibold text-brand">{formatPhone(r.from_phone)}</a></dd></>}
                      <dt className="text-muted">Device</dt>
                      <dd className="break-words" title={r.user_agent}>{r.device || "—"}</dd>
                      <dt className="text-muted">Their time</dt>
                      <dd>{r.local_time || "—"}</dd>
                      <dt className="text-muted">App language</dt>
                      <dd>{r.app_lang === "en" ? "English" : r.app_lang === "es" ? "Spanish" : "—"}</dd>
                    </dl>
                    {r.errors && (
                      <details className="text-xs">
                        <summary className="cursor-pointer font-semibold text-red-700">Errors the browser saw</summary>
                        <pre className="mt-1 overflow-x-auto rounded-lg bg-gray-50 p-2 whitespace-pre-wrap">{r.errors}</pre>
                      </details>
                    )}
                  </div>
                  {(shot || photo) && (
                    <div className="mt-2 flex shrink-0 gap-2 lg:mt-0">
                      {shot && (
                        <a href={shot} target="_blank" rel="noopener" title="Open the screenshot">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={shot} alt="Screenshot" className="h-44 w-28 rounded-lg border border-line object-cover object-top" />
                        </a>
                      )}
                      {photo && (
                        <a href={photo} target="_blank" rel="noopener" title="Open their photo">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={photo} alt="Their photo" className="h-44 w-28 rounded-lg border border-line object-cover" />
                        </a>
                      )}
                    </div>
                  )}
                </div>

                <form action={updateProblem} className="space-y-2">
                  <input type="hidden" name="$id" value={r.id} />
                  <textarea name="reply" rows={2} maxLength={4000} defaultValue={r.reply_en || r.reply} className="f-input"
                    placeholder="Answer them in English (optional)" />
                  {r.reply && <p data-testid="told-by" className="text-xs text-muted">{r.told_by ? `📨 They got this answer by ${r.told_by}.` : "This answer is in their Help. It wasn't sent by WhatsApp, text or email."}</p>}
                  <div className="flex flex-wrap gap-2">
                    {STATUS_BUTTONS.filter((b) => b.key !== r.status).map((b) => (
                      <button key={b.key} name="status" value={b.key} className={b.key === "fixed" ? "f-btn" : "f-btn-light"}>{b.label}</button>
                    ))}
                    <button className="f-btn-light">Save answer</button>
                  </div>
                </form>
              </>
              ),
            };
          })} />
      )}
    </main>
  );
}
