/** The question above the bottom tabs, once: turn alerts on? */
export function AskCard({ words, onYes, onLater, busy }: { words: { title: string; body: string; yes: string; later: string }; onYes: () => void; onLater: () => void; busy?: boolean }) {
  return (
    <div className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md px-3" data-testid="push-ask">
      <div className="card border border-brand/30 shadow-lg">
        <p className="text-[15px] font-bold">🔔 {words.title}</p>
        <p className="mt-0.5 text-sm text-gray-700">{words.body}</p>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={onYes} disabled={busy} className="btn-primary flex-1">{words.yes}</button>
          <button type="button" onClick={onLater} className="btn-secondary w-auto! shrink-0 px-4">{words.later}</button>
        </div>
      </div>
    </div>
  );
}
