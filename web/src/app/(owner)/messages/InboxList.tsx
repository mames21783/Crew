import { readDb, requireBusiness } from "@/lib/data";
import type { Dict, Lang } from "@/lib/dictionary";
import { previewLine } from "@/lib/chat-view";
import type { ChatMessage } from "@/lib/inbox";
import { MEDIA_LABEL, mediaKind } from "@/lib/whatsapp-rules";
import { formatDay } from "@/lib/dates";
import { ChevronRightIcon } from "@/components/Icons";
import Link from "next/link";
import { after } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { fillAppLanguage, missingAppLanguage } from "@/lib/chat-fill";
import { ChatLink } from "./ChatLink";

type Row = {
  id: string; customer_id: string; preview: string; unread: number; last_message_at: string | null;
  customers: { name: string } | { name: string }[] | null;
  /** Only the last one. */
  messages: ChatMessage[] | null;
};

/** The last message in the app's language; the saved preview is in the language the business signed up with. */
function lastLine(r: Row, lang: Lang) {
  const m = r.messages?.[0];
  if (!m) return r.preview;
  const words = previewLine(m, lang);
  return words || (m.kind === "media" && m.media_type ? MEDIA_LABEL[lang][mediaKind(m.media_type)] : r.preview);
}

function when(iso: string | null, lang: Lang) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Date.now() - d.getTime() < 20 * 3600 * 1000) {
    return d.toLocaleTimeString(lang === "es" ? "es-US" : "en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
  }
  return formatDay(iso, lang);
}

/**
 * Every conversation, newest first. The phone shows it as the Mensajes
 * screen; a laptop shows it beside the open conversation.
 */
export async function InboxList({ t, lang, className = "" }: { t: Dict; lang: Lang; className?: string }) {
  const { business, role } = await requireBusiness();
  const db = await readDb();
  const { data, error } = await db.from("conversations").select("id, customer_id, preview, unread, last_message_at, customers (name), messages (*)")
    .eq("business_id", business.id).not("last_message_at", "is", null)
    .order("last_message_at", { ascending: false }).limit(200)
    .order("created_at", { referencedTable: "messages", ascending: false }).limit(1, { referencedTable: "messages" });
  if (error && error.code !== "42P01" && error.code !== "PGRST205") console.error("conversations failed", error.message);
  const rows = (data ?? []) as Row[];
  // Last messages with no version in the app's language yet; the list shows them at its next refresh.
  const admin = adminClient();
  const missing = rows.flatMap((r) => missingAppLanguage(r.messages ?? [], lang));
  if (admin && role !== "support" && missing.length) {
    after(() => fillAppLanguage(admin, business.id, missing, lang).catch((e) => console.error("app language failed", e)));
  }

  if (rows.length === 0) {
    return (
      <div className={`card text-center ${className}`}>
        <p className="text-3xl" aria-hidden="true">💬</p>
        <p className="mt-2 text-sm text-muted">{t.inboxEmpty}</p>
        <Link href="/messages/new" className="mt-3 inline-block rounded-full bg-[#25d366] px-5 py-2.5 font-bold text-white active:bg-[#1da851]">✏️ {t.newMessage}</Link>
      </div>
    );
  }
  return (
    <ul className={`card divide-y divide-gray-100 py-0 ${className}`}>
      {rows.map((r) => {
        const name = (Array.isArray(r.customers) ? r.customers[0] : r.customers)?.name ?? "";
        return (
          <li key={r.id}>
            <ChatLink href={`/messages/${r.customer_id}`}>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-light font-bold text-brand-dark" aria-hidden="true">
                {name.slice(0, 1).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2">
                  <span className={`flex-1 truncate ${r.unread > 0 ? "font-bold" : "font-semibold"}`}>{name}</span>
                  <span className="shrink-0 text-xs text-muted">{when(r.last_message_at, lang)}</span>
                </span>
                <span className={`block truncate text-sm ${r.unread > 0 ? "font-semibold text-gray-900" : "text-muted"}`} data-testid="chat-preview">{lastLine(r, lang)}</span>
              </span>
              {r.unread > 0 ? (
                <span className="grid h-6 min-w-6 place-items-center rounded-full bg-[#25d366] px-1.5 text-xs font-bold text-white">{r.unread}</span>
              ) : (
                <ChevronRightIcon className="h-4 w-4 text-gray-400" />
              )}
            </ChatLink>
          </li>
        );
      })}
    </ul>
  );
}
