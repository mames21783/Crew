import { brand } from "@/config/brand";
import { isConfigured, setupProblems } from "@/lib/env";
import { getT } from "@/lib/i18n";

export default async function SetupPage({ searchParams }: PageProps<"/setup">) {
  const { problem } = await searchParams;
  const { t } = await getT();
  const messages = setupProblems.map(
    (p) =>
      ({
        "url-missing": t.setupUrlMissing,
        "url-invalid": t.setupUrlInvalid,
        "key-missing": t.setupKeyMissing,
      })[p],
  );
  if (isConfigured && problem === "connect") messages.push(t.setupConnect);

  return (
    <main className="mx-auto max-w-md px-5 py-16">
      <h1 className="text-2xl font-bold text-brand">{brand.name}</h1>
      <div className="card mt-6">
        <h2 className="text-lg font-semibold">{t.setupTitle}</h2>
        {messages.length ? (
          <ul className="mt-3 list-disc space-y-2 pl-5 text-gray-700">
            {messages.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-gray-600">{t.setupBody}</p>
        )}
        <p className="mt-4 text-sm text-gray-500">{t.setupRedeploy}</p>
      </div>
    </main>
  );
}
