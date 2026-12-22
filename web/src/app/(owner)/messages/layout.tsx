import { Suspense } from "react";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { InboxList } from "./InboxList";

/**
 * On a laptop, Mensajes is two panes: the inbox on the left and the open
 * conversation on the right. On a phone the left pane is hidden and each
 * screen works as before.
 */
export default async function MessagesLayout({ children }: LayoutProps<"/messages">) {
  const { t, lang } = await getT();
  return (
    <div className="lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start lg:gap-5">
      <aside data-testid="inbox-pane" className="hidden lg:sticky lg:top-4 lg:block lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto">
        <div className="flex items-center gap-2 px-1 pt-4 pb-3">
          <h2 className="flex-1 text-2xl font-bold tracking-tight">{t.inboxTitle}</h2>
          <Link href="/messages/new" className="rounded-full bg-[#25d366] px-3 py-1.5 text-sm font-bold text-white active:bg-[#1da851]">✏️ {t.newMessage}</Link>
        </div>
        <Suspense fallback={null}>
          <InboxList t={t} lang={lang} />
        </Suspense>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
