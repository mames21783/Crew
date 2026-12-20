import Link from "next/link";
import { readDb, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { isDemoViewer } from "@/lib/demo-server";
import { whatsappConfigured } from "@/lib/whatsapp";
import { formatDay } from "@/lib/dates";
import { PageHeader } from "@/components/PageHeader";
import { AutoRefresh } from "@/components/AutoRefresh";
import { ChevronRightIcon } from "@/components/Icons";
import { after } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { summarizeQuietConversations } from "@/lib/chat-summary";

type Row = {
  id: string; customer_id: string; preview: string; unread: number; last_message_at: string | null;
  customers: { name: string } | { name: string }[] | null;
};

function when(iso: string | null, lang: "es" | "en") {
  if (!iso) return "";
  const d = new Date(iso);
  if (Date.now() - d.getTime() < 20 * 3600 * 1000) {
    return d.toLocaleTimeString(lang === "es" ? "es-US" : "en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
  }
  return formatDay(iso, lang);
}

export default async function MessagesPage() {
  const { business, role } = await requireBusiness();
  const { t, lang } = await getT();
  const admin = adminClient();
  // Quiet chats with new messages get a summary in the customer's notes.
  if (admin && role !== "support") after(() => summarizeQuietConversations(admin, business.id).catch((e) => console.error("summaries failed", e)));
  const db = await readDb();
  const [{ data, error }, demo] = await Promise.all([
    db.from("conversations").select("id, customer_id, preview, unread, last_message_at, customers (name)")
      .eq("business_id", business.id).not("last_message_at", "is", null)
      .order("last_message_at", { ascending: false }).limit(200),
    isDemoViewer(),
  ]);
  if (error && error.code !== "42P01" && error.code !== "PGRST205") console.error("conversations failed", error.message);
  const rows = (data ?? []) as Row[];

  return (
    <main className="pb-6">
      <AutoRefresh seconds={8} />
      <PageHeader title={t.inboxTitle} />
      {!whatsappConfigured && !demo && (
        <p className="mx-4 mb-3 rounded-xl bg-amber-50 p-3 text-sm font-medium text-amber-900">{t.inboxNotReady}</p>
      )}
      {rows.length === 0 ? (
        <div className="card mx-4 text-center">
          <p className="text-3xl" aria-hidden="true">💬</p>
          <p className="mt-2 text-sm text-muted">{t.inboxEmpty}</p>
        </div>
      ) : (
        <ul className="card mx-4 divide-y divide-gray-100 py-0">
          {rows.map((r) => {
            const name = (Array.isArray(r.customers) ? r.customers[0] : r.customers)?.name ?? "";
            return (
              <li key={r.id}>
                <Link href={`/messages/${r.customer_id}`} className="flex items-center gap-3 py-3 active:bg-gray-50">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-light font-bold text-brand-dark" aria-hidden="true">
                    {name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className={`flex-1 truncate ${r.unread > 0 ? "font-bold" : "font-semibold"}`}>{name}</span>
                      <span className="shrink-0 text-xs text-muted">{when(r.last_message_at, lang)}</span>
                    </span>
                    <span className={`block truncate text-sm ${r.unread > 0 ? "font-semibold text-gray-900" : "text-muted"}`}>{r.preview}</span>
                  </span>
                  {r.unread > 0 ? (
                    <span className="grid h-6 min-w-6 place-items-center rounded-full bg-[#25d366] px-1.5 text-xs font-bold text-white">{r.unread}</span>
                  ) : (
                    <ChevronRightIcon className="h-4 w-4 text-gray-400" />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
