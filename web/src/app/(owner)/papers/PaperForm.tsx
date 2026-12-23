import { CheckedForm } from "@/components/CheckedForm";
import type { Dict, Lang } from "@/lib/dictionary";
import { PAPER_KINDS, type Paper } from "@/lib/papers";
import { savePaper } from "./actions";

/** Add or change one paper: what it is, its number, when it expires. */
export function PaperForm({ paper, t, lang, serverVoice }: { paper: Partial<Paper>; t: Dict; lang: Lang; serverVoice: boolean }) {
  return (
    <CheckedForm action={savePaper} className="card space-y-3" data-testid="paper-form" t={t} lang={lang} serverVoice={serverVoice}>
      {paper.id && <input type="hidden" name="$id" value={paper.id} />}
      <div>
        <label htmlFor="kind" className="field-label">{t.paperKind}</label>
        <select id="kind" name="kind" className="field-input" defaultValue={paper.kind ?? "insurance"}>
          {PAPER_KINDS.map((k) => <option key={k} value={k}>{t.paperKinds[k]}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="name" className="field-label">{t.paperName}</label>
        <input id="name" name="name" className="field-input" defaultValue={paper.name ?? ""} required maxLength={120} placeholder={t.paperNamePlaceholder} />
      </div>
      <div>
        <label htmlFor="number" className="field-label">{t.paperNumber}</label>
        <input id="number" name="number" className="field-input" defaultValue={paper.number ?? ""} maxLength={80} />
      </div>
      <div>
        <label htmlFor="expires_on" className="field-label">{t.paperExpires}</label>
        <input id="expires_on" name="expires_on" type="date" className="field-input" defaultValue={paper.expires_on ?? ""} />
        <p className="mt-1 text-xs text-muted">{t.paperExpiresHelp}</p>
      </div>
      <div>
        <label htmlFor="notes" className="field-label">{t.paperNotes}</label>
        <textarea id="notes" name="notes" rows={2} className="field-input" defaultValue={paper.notes ?? ""} maxLength={1000} />
      </div>
      <button className="btn-primary w-full">{t.save}</button>
    </CheckedForm>
  );
}
