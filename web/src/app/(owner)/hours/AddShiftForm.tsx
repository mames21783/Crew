"use client";

import type { Dict, Lang } from "@/lib/dictionary";
import { CheckedForm } from "@/components/CheckedForm";
import { addShift } from "./actions";

type Option = { id: string; label: string };

/** Hours added by hand, for any day. The same clock in and clock out is asked about, never saved as 24 hours. */
export function AddShiftForm({ t, lang, serverVoice, crew, jobs, today }: {
  t: Dict; lang: Lang; serverVoice: boolean; crew: Option[]; jobs: Option[]; today: string;
}) {
  const sameTime = (form: HTMLFormElement): Record<string, string> => {
    const times = new FormData(form);
    return times.get("in") === times.get("out") ? { "shift-out": t.hoursSameTime } : {};
  };
  return (
    <CheckedForm action={addShift} check={sameTime} t={t} lang={lang} serverVoice={serverVoice} className="card space-y-3" data-testid="add-shift">
      <h2 className="font-bold">➕ {t.hoursAddShift}</h2>
      <select id="shift-member" name="member" className="field-input" aria-label={t.name} required>
        {crew.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
      </select>
      {/* The day gets its own row: side by side, a phone cut off the year and AM/PM. */}
      <label className="block"><span className="field-label">{t.hoursPickDay}</span>
        <input id="shift-day" name="day" type="date" className="field-input" defaultValue={today} required /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="min-w-0"><span className="field-label">{t.clockIn}</span>
          <input id="shift-in" name="in" type="time" className="field-input" defaultValue="08:00" required /></label>
        <label className="min-w-0"><span className="field-label">{t.clockOut}</span>
          <input id="shift-out" name="out" type="time" className="field-input" defaultValue="16:00" required /></label>
      </div>
      <select id="shift-job" name="job" className="field-input" aria-label={t.jobsTitle} defaultValue="">
        <option value="">{t.hoursNoJob}</option>
        {jobs.map((j) => <option key={j.id} value={j.id}>{j.label}</option>)}
      </select>
      <button className="btn-secondary w-full">{t.save}</button>
    </CheckedForm>
  );
}
