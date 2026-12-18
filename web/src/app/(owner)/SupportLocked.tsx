import Link from "next/link";

/** What Cuadrix support sees on money, banking and plan screens: they stay private. */
export function SupportLocked({ what }: { what: string }) {
  return (
    <main className="px-4 pt-6">
      <div className="card space-y-2 text-center">
        <p className="text-3xl" aria-hidden="true">🔒</p>
        <p className="font-bold">{what} is private</p>
        <p className="text-sm text-muted">Admin mode can&apos;t see or change the owner&apos;s money, bank, Stripe account or plan.</p>
        <Link href="/home" className="inline-block text-sm font-semibold text-brand">Back to home</Link>
      </div>
    </main>
  );
}
