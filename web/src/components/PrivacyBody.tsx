import { brand } from "@/config/brand";
import { privacy, privacyUpdated } from "@/config/privacy";
import type { Lang } from "@/lib/dictionary";

type Section = { heading: string; paragraphs?: string[]; bullets?: string[] };

function Block({ s }: { s: Section }) {
  return (
    <section className="mt-6">
      <h2 className="text-lg font-bold">{s.heading}</h2>
      {s.paragraphs?.map((p) => <p key={p} className="mt-2 text-gray-700">{p}</p>)}
      {s.bullets && (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-gray-700">
          {s.bullets.map((b) => <li key={b}>{b}</li>)}
        </ul>
      )}
    </section>
  );
}

/** The privacy note's text. On /privacy, and inside the pilot agreement so owners never leave the page to read it. */
export function PrivacyBody({ lang, className = "card mx-4" }: { lang: Lang; className?: string }) {
  const n = privacy[lang];
  const updated = new Date(`${privacyUpdated}T12:00:00`).toLocaleDateString(lang === "es" ? "es-US" : "en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  return (
    <article className={className}>
      <p className="text-sm text-gray-500">
        {n.updatedLabel}: {updated}
      </p>
      <p className="mt-3 text-gray-700">{n.intro}</p>

      {n.sections.map((s) => <Block key={s.heading} s={s} />)}

      <section className="mt-6">
        <h2 className="text-lg font-bold">{n.servicesHeading}</h2>
        <p className="mt-2 text-gray-700">{n.servicesIntro}</p>
        <ul className="mt-3 space-y-3">
          {n.services.map((s) => (
            <li key={s.name} className="rounded-xl bg-gray-50 p-3 text-sm text-gray-700">
              <p className="font-semibold text-gray-900">{s.name}</p>
              <p className="mt-1"><span className="text-gray-500">{n.servicesColumns[1]}:</span> {s.does}</p>
              <p className="mt-1"><span className="text-gray-500">{n.servicesColumns[2]}:</span> {s.gets}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-gray-700">{n.servicesAfter}</p>
      </section>

      {n.moreSections.map((s) => <Block key={s.heading} s={s} />)}

      <p className="mt-6 text-gray-700">
        {brand.contactEmail ? (
          <>
            {n.contactLabel}{" "}
            <a href={`mailto:${brand.contactEmail}`} className="text-brand underline">
              {brand.contactEmail}
            </a>
          </>
        ) : (
          n.contactFallback
        )}
      </p>
    </article>
  );
}
