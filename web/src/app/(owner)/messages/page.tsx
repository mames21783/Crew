import { requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { isDemoViewer } from "@/lib/demo-server";
import { whatsappConfigured } from "@/lib/whatsapp";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { AutoRefresh } from "@/components/AutoRefresh";
import { after } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { summarizeQuietConversations } from "@/lib/chat-summary";
import { InboxList } from "./InboxList";

export default async function MessagesPage() {
  const { business, role } = await requireBusiness();
  const { t, lang } = await getT();
  const admin = adminClient();
  // Quiet chats with new messages get a summary in the customer's notes.
  if (admin && role !== "support") after(() => summarizeQuietConversations(admin, business.id).catch((e) => console.error("summaries failed", e)));
  const demo = await isDemoViewer();

  return (
    <main className="pb-6">
      <AutoRefresh seconds={8} />
      <div className="lg:hidden">
        <PageHeader title={t.inboxTitle}
          action={<Link href="/messages/new" className="rounded-full bg-[#25d366] px-3.5 py-2 text-sm font-bold text-white active:bg-[#1da851]">✏️ {t.newMessage}</Link>} />
      </div>
      {!whatsappConfigured && !demo && (
        <p className="mx-4 mb-3 rounded-xl bg-amber-50 p-3 text-sm font-medium text-amber-900 lg:mx-0 lg:mt-16">{t.inboxNotReady}</p>
      )}
      <InboxList t={t} lang={lang} className="mx-4 lg:hidden" />
      <div className="mt-16 hidden rounded-2xl border border-dashed border-line bg-white p-10 text-center text-muted lg:block">
        <p className="text-4xl" aria-hidden="true">💬</p>
        <p className="mt-2 font-semibold">{t.deskPickChat}</p>
      </div>
    </main>
  );
}
