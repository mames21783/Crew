import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { getCustomer, readDb, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import type { Dict, Lang } from "@/lib/dictionary";
import { isDemoViewer } from "@/lib/demo-server";
import { smsReady, whatsappConfigured } from "@/lib/whatsapp";
import { adminClient } from "@/lib/supabase/admin";
import { NO_WORDS, saveIncomingMedia, translateIncoming, VOICE_BY_TEXT, VOICE_FAILED, VOICE_LATER, type ChatMessage } from "@/lib/inbox";
import { voiceConfigured } from "@/lib/voice";
import { incomingView, sentView } from "@/lib/chat-view";
import { fillAppLanguage, missingAppLanguage } from "@/lib/chat-fill";
import { aiConfigured } from "@/lib/ai";
import { mediaKind, type MediaKind } from "@/lib/whatsapp-rules";
import { formatDay } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import { PageHeader } from "@/components/PageHeader";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Composer } from "./Composer";
import { HearButton } from "./HearButton";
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

/** Why a sent message has no voice note (the owner asked for one). */
const voiceNote: Record<string, keyof Dict> = { [VOICE_LATER]: "chatVoiceLater", [VOICE_BY_TEXT]: "chatVoiceByText", [VOICE_FAILED]: "chatVoiceFailed" };

const mediaLabelKey: Record<MediaKind, keyof Dict> = { voice: "chatVoiceNote", photo: "chatPhoto", video: "chatVideo", file: "chatFile" };

/** The voice note player, photo, video or file link, from the business's private copy. */
function Media({ m, t }: { m: ChatMessage; t: Dict }) {
  const kind = mediaKind(m.media_type);
  const label = String(t[mediaLabelKey[kind]]);
  if (!m.media_path) {
    if (m.media_url) return <p className="text-[13px] font-semibold text-gray-600">{label} · <span className="font-normal italic">{t.chatMediaLoading}</span></p>;
    if (m.error === "media") return <p className="text-[15px]">{label}<br /><span className="text-sm text-gray-600">{t.chatMediaFailed}</span></p>;
    return <p className="text-[15px]">{t.chatMedia}</p>; // sent before the app could keep files
  }
  const src = `/api/chat-media/${m.id}`;
  if (kind === "voice") {
    return (
      <div>
        <p className="mb-1 text-[11px] font-semibold tracking-wide uppercase text-gray-500">{label}</p>
        <audio controls preload="none" src={src} data-testid="chat-voice" className="h-10 w-64 max-w-full" />
      </div>
    );
  }
  if (kind === "photo") {
    // eslint-disable-next-line @next/next/no-img-element -- a private, short-lived link; next/image can't fetch it
    return <img src={src} alt={label} loading="lazy" data-testid="chat-photo" className="max-h-80 w-auto max-w-full rounded-xl bg-gray-100" />;
  }
  if (kind === "video") return <video controls preload="metadata" src={src} className="max-h-80 max-w-full rounded-xl" />;
  return (
    <a href={src} target="_blank" rel="noopener noreferrer" data-testid="chat-file"
      className="inline-block rounded-xl border border-line bg-gray-50 px-3 py-2 text-sm font-semibold text-brand">{label} · {t.chatOpenFile}</a>
  );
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
    const late = (m: ChatMessage) => new Date(now).getTime() - new Date(m.created_at).getTime() > 20_000;
    const stuck = messages.filter((m) => m.direction === "in" && (m.kind === "text" || m.kind === "media") && !m.body_lang && late(m));
    const missing = missingAppLanguage(messages, lang);
    if (missing.length) after(() => fillAppLanguage(admin, business.id, missing, lang).catch((e) => console.error("app language failed", e)));
    after(async () => {
      if (conv.unread > 0) await admin.from("conversations").update({ unread: 0 }).eq("id", conv.id);
      for (const m of stuck.slice(0, 5)) {
        if (m.media_url && !m.media_path) await saveIncomingMedia(admin, m.id);
        await translateIncoming(admin, m.id, business.id, ownerLang, conv.id);
      }
    });
  }

  const custLangName = customer.language === "es" ? t.chatLangEs : t.chatLangEn;
  const first = customer.name.trim().split(/\s+/)[0] ?? customer.name;
  const canSend = role === "owner" || role === "office";
  const missingIds = new Set(missingAppLanguage(messages, lang).map((m) => m.id));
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
          const incoming = out ? null : incomingView(m, lang);
          const { main, other, translated } = incoming ?? sentView(m, lang);
          const media = m.kind === "media";
          const voice = media && mediaKind(m.media_type) === "voice";
          const waiting = !out && !m.body_lang && !(media && m.media_url);
          const pending = waiting && (m.kind === "text" || (media && !!m.body));
          const transcribing = waiting && voice && !!m.media_path && !m.body;
          const translatingNow = aiConfigured && canSend && missingIds.has(m.id);
          const words = !!main && main !== "📎";
          const status = out ? statusKey[m.status] : null;
          return (
            <li key={m.id} className={`flex ${out ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] min-w-0 rounded-2xl px-3.5 py-2 shadow-sm [overflow-wrap:anywhere] ${out ? "rounded-br-md bg-[#d9fdd3]" : "rounded-bl-md bg-white"}`}>
                {media && <Media m={m} t={t} />}
                {words && <p className={`text-[15px] whitespace-pre-wrap wrap-anywhere ${media ? "mt-1.5" : ""}`}>{main}</p>}
                {transcribing && <p className="mt-1 text-xs text-muted italic">{t.chatTranscribing}</p>}
                {voice && m.media_path && m.body_lang === NO_WORDS && !m.body && <p className="mt-1 text-xs text-gray-600">{t.chatNoWords}</p>}
                {(pending || translatingNow) && <p className="mt-1 text-xs text-muted italic">{t.chatTranslating}</p>}
                {incoming && words && !pending && canSend && (
                  <HearButton key={incoming.lang} messageId={m.id} lang={incoming.lang} label={incoming.lang === "en" ? t.chatHearEn : t.chatHearEs}
                    busyLabel={t.chatHearBusy} failedLabel={t.chatHearFailed} />
                )}
                {other && (
                  <div className="mt-1.5 border-t border-black/10 pt-1.5 text-[13px] text-gray-600">
                    <p className="text-[11px] font-semibold tracking-wide uppercase text-gray-500">🌎 {out ? (translated ? t.chatYouWrote : t.chatTheyRead) : !translated ? (m.translation_lang === "en" ? t.chatInEn : t.chatInEs) : voice ? t.chatOriginalSaid : t.chatOriginal}</p>
                    <p className="whitespace-pre-wrap wrap-anywhere">{other}</p>
                  </div>
                )}
                {out && m.media_path && (
                  <div className="mt-1.5">
                    <p className="mb-1 text-[11px] font-semibold tracking-wide uppercase text-gray-500">🔊 {t.chatTheyHear}</p>
                    <audio controls preload="none" src={`/api/chat-media/${m.id}`} data-testid="chat-sent-voice" className="h-10 w-64 max-w-full" />
                  </div>
                )}
                {out && voiceNote[m.error] && <p className="mt-1 text-xs text-gray-600">{String(t[voiceNote[m.error]])}</p>}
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
        ready && <Composer customerId={customer.id} serverVoice={voiceConfigured} hint={t.chatHint.replace("{name}", first).replace("{lang}", custLangName)} t={t} />
      ) : (
        <p className="mx-4 mt-4 text-sm text-muted">{t.chatSupportLocked}</p>
      )}
    </main>
  );
}
