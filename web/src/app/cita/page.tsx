import type { Metadata } from "next";
import Link from "next/link";
import { BOOKING_PAGE } from "@/config/booking";
import { brand } from "@/config/brand";
import { getLang } from "@/lib/i18n";

export const metadata: Metadata = {
  title: `Agenda 15 minutos · ${brand.name}`,
  description: BOOKING_PAGE.es.sub,
};

/**
 * Public "book a time" page: the link on social posts and in the promo video.
 * The address stays the same if the calendar behind it ever changes (brand.bookingUrl).
 */
export default async function BookingPage({ searchParams }: PageProps<"/cita">) {
  const params = await searchParams;
  const lang = params.lang === "en" ? "en" : params.lang === "es" ? "es" : await getLang();
  const s = BOOKING_PAGE[lang];
  const digits = brand.contactPhone.replace(/\D/g, "").slice(-10);
  const whatsapp = `https://wa.me/1${digits}?text=${encodeURIComponent(s.whatsappText)}`;
  const calendar: string = brand.bookingUrl;

  return (
    <main className="mx-auto max-w-md px-4 pt-[max(env(safe-area-inset-top),1.5rem)] pb-12">
      <div className="flex items-center justify-between">
        <span className="text-2xl font-extrabold tracking-tight text-brand">{brand.name}</span>
        <div className="inline-flex rounded-full bg-black/5 p-[3px] text-[13px] font-bold" aria-label="Idioma / Language">
          {(["es", "en"] as const).map((l) => (
            <Link key={l} href={`?lang=${l}`} aria-current={lang === l ? "page" : undefined}
              className={`rounded-full px-[11px] py-[5px] ${lang === l ? "bg-white text-brand shadow-sm" : "text-gray-600"}`}>
              {l.toUpperCase()}
            </Link>
          ))}
        </div>
      </div>

      <h1 className="mt-8 text-[34px] leading-tight font-extrabold tracking-tight">{s.title}</h1>
      <p className="mt-2 text-lg text-gray-700">{s.sub}</p>

      <div className="mt-6 space-y-2">
        {calendar && (
          <a href={calendar} className="btn-primary" data-testid="booking-main">📅 {s.pickTime}</a>
        )}
        <a href={whatsapp} className={calendar ? "btn-secondary" : "btn-primary"} data-testid={calendar ? undefined : "booking-main"}>
          💬 {s.whatsapp}
        </a>
      </div>

      <ol className="card mt-6 space-y-3">
        {s.steps.map((step, i) => (
          <li key={step} className="flex gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand font-bold text-white">{i + 1}</span>
            <span className="pt-0.5">{step}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 rounded-2xl bg-brand-light px-3.5 py-3 text-sm font-semibold text-brand-dark">🗣️ {s.language}</p>

      <Link href="/demo" className="mt-6 block text-center font-semibold text-brand">{s.demo} →</Link>
      <p className="mt-8 text-center text-xs text-gray-400">© {new Date().getFullYear()} {brand.company} · {brand.name}</p>
    </main>
  );
}
