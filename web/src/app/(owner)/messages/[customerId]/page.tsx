import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { getCustomer, readDb, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import type { Dict, Lang } from "@/lib/dictionary";
import { isDemoViewer } from "@/lib/demo-server";
import { smsReady, whatsappConfigured } from "@/lib/whatsapp";
import { adminClient } from "@/lib/supabase/admin";
import { translateIncoming, type ChatMessage } from "@/lib/inbox";
import { formatDay } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import { PageHeader } from "@/components/PageHeader";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Composer } from "./Composer";
import { summarizeChat } from "../actions";

const statusKey: Record<ChatMessage["status"], keyof Dict | null> = {
  queued: "chatStatusQueued", sent: "chatStatusSent", delivered: "chatStatusDelivered", read: "chatStatusRead",
  failed: "chatStatusFailed", demo: "chatStatusDemo", received: null,
};

function stamp(iso: string, lang: Lang) {
  const d = new Date(iso);
  const time = d.toLocaleTimeString(lang === "es" ? "es-US" : "en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
  return Date.now() - d.getTime() < 20 * 3600 * 1000 ? time : `${formatDay(iso, lang)} · ${time}`;
}

/** The owner reads their own language first; the other version sits underneath, smaller. */
function views(m: ChatMessage, ownerLang: string) {
  if (m.kind === "estimate" || m.kind === "invoice") return { main: m.translation || m.body, other: m.translation ? m.body : "" };
  if (m.body_lang && m.body_lang !== ownerLang && m.translation) return { main: m.translation, other: m.body };
  return { main: m.body, other: m.translation };
}

export default async function ChatPage({ params, searchParams }: PageProps<"/messages/[customerId]">) {
  const { customerId } = await params;
  const summary = String((await searchParams).summary ?? "");
  const { t, lang } = await getT();
  const [{ business, role }, customer, demo] = await Promise.all([requireBusiness(), getCustomer(customerId), isDemoViewer()]);
  if (!customer) notFound();
  const ownerLang = business.owner_language === "en" ? "en" : "es";
  const db = await readDb();
  const { data: conv } = await db.from("conversations").select("*")
    .eq("business_id", business.id).eq("customer_id", customer.id).maybeSingle();
  const now = new Date().toISOString();
  const { data } = conv
    ? await db.from("messages").select("*")
      .eq("conversation_id", conv.id).lte("created_at", now).order("created_at", { ascending: true }).limit(300)
    : { data: [] };
  const messages = (data ?? []) as ChatMessage[];

  const admin = adminClient();
  if (conv && admin && role !== "support") {
    // Mark as read, and translate anything the first try missed.
    const stuck = messages.filter((m) => m.direction === "in" && m.kind === "text" && !m.body_lang && new Date(now).getTime() - new Date(m.created_at).getTime() > 20_000);
    after(async () => {
      if (conv.unread > 0) await admin.from("conversations").update({ unread: 0 }).eq("id", conv.id);
      for (const m of stuck.slice(0, 5)) await translateIncoming(admin, m.id, business.id, ownerLang, conv.id);
    });
  }

  const custLangName = customer.language === "es" ? t.chatLangEs : t.chatLangEn;
  const first = customer.name.trim().split(/\s+/)[0] ?? customer.name;
  const canSend = role === "owner" || role === "office";
  const ready = demo || whatsappConfigured;

  return (
    <main className="pb-36 lg:pb-0">
      <AutoRefresh seconds={4} />
      <PageHeader title={customer.name} backHref="/messages" backLabel={t.back}
        action={<Link href={`/customers/${customer.id}`} className="rounded-full px-3 py-1.5 text-sm font-semibold text-brand active:bg-black/5">{t.customer}</Link>} />
      <p className="-mt-2 px-4 pb-2 text-xs text-muted">
        {customer.phone ? formatPhone(customer.phone) : ""} · {(conv?.channel === "sms" && smsReady ? t.chatViaText : t.chatViaCuadrix).replace("{business}", business.name)}
      </p>
      {!ready && <p className="mx-4 mb-3 rounded-xl bg-amber-50 p-3 text-sm font-medium text-amber-900">{t.inboxNotReady}</p>}

      <ol className="space-y-2 px-3">
        {messages.map((m) => {
          const out = m.direction === "out";
          const { main, other } = views(m, ownerLang);
          const pending = !out && m.kind === "text" && !m.body_lang;
          const status = out ? statusKey[m.status] : null;
          return (
            <li key={m.id} className={`flex ${out ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] min-w-0 rounded-2xl px-3.5 py-2 shadow-sm [overflow-wrap:anywhere] ${out ? "rounded-br-md bg-[#d9fdd3]" : "rounded-bl-md bg-white"}`}>
                <p className="text-[15px] whitespace-pre-wrap wrap-anywhere">{m.kind === "media" ? t.chatMedia : main}</p>
                {pending && <p className="mt-1 text-xs text-muted italic">{t.chatTranslating}</p>}
                {other && m.kind !== "media" && (
                  <div className="mt-1.5 border-t border-black/10 pt-1.5 text-[13px] text-gray-600">
                    <p className="text-[11px] font-semibold tracking-wide uppercase text-gray-500">🌎 {out ? t.chatTheyRead : t.chatOriginal}</p>
                    <p className="whitespace-pre-wrap wrap-anywhere">{other}</p>
                  </div>
                )}
                <p className="mt-1 text-right text-[11px] text-gray-500">
                  {m.channel === "sms" && <>{t.chatByText} · </>}
                  {stamp(m.created_at, lang)}
                  {status && <> · <span className={m.status === "failed" ? "font-semibold text-red-600" : m.status === "read" ? "text-sky-600" : ""}>{String(t[status])}</span></>}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      {messages.length === 0 && (
        <p className="mx-4 rounded-2xl bg-white p-4 text-center text-sm text-muted">{t.chatHint.replace("{name}", first).replace("{lang}", custLangName)}</p>
      )}

      {summary && (
        <p role="status" className="mx-4 mt-3 rounded-xl bg-brand-light p-3 text-sm font-semibold text-brand-dark">
          {summary === "1" ? t.chatSummarized : t.chatSummaryNone}
        </p>
      )}
      {canSend && messages.length > 0 && (
        <form action={summarizeChat} className="mx-4 mt-4 text-center">
          <input type="hidden" name="$customer" value={customer.id} />
          <button className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-brand active:bg-gray-50">{t.chatSummarize}</button>
          <p className="mt-1 text-xs text-muted">{t.chatSummaryAuto}</p>
        </form>
      )}

      {canSend ? (
        ready && <Composer customerId={customer.id} hint={t.chatHint.replace("{name}", first).replace("{lang}", custLangName)} t={t} />
      ) : (
        <p className="mx-4 mt-4 text-sm text-muted">{t.chatSupportLocked}</p>
      )}
    </main>
  );
}
