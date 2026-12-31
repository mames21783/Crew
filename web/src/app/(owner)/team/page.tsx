import { requireBusiness } from "@/lib/data";
import { isDaily, rateCents } from "@/lib/hours";
import { listCrew } from "@/lib/jobs";
import { getSubscription } from "@/lib/billing";
import { getT } from "@/lib/i18n";
import { siteOrigin } from "@/lib/origin";
import { shareLinks } from "@/lib/share";
import { canInvite, seatLimit } from "@/lib/crew-rules";
import { formatMoney } from "@/lib/money";
import { fill } from "@/lib/dictionary";
import { CrewTabs } from "../schedule/CrewTabs";
import { Guide } from "@/components/Guide";
import { PageHeader } from "@/components/PageHeader";
import { SupportLocked } from "../SupportLocked";
import { AddCrewForm } from "./AddCrewForm";
import { inviteCrewMember, removeCrewMember, updateCrewPay } from "./actions";
import { voiceConfigured } from "@/lib/voice";

/** Tu equipo: the roster, who has the app, invite links and pay per hour. */
export default async function TeamPage({ searchParams }: PageProps<"/team">) {
  const { business, role } = await requireBusiness();
  if (role === "support") return <SupportLocked what="The team" />;
  const { t, lang } = await getT();
  const guide = (await searchParams).guia === "1";
  const [crew, sub, origin] = await Promise.all([listCrew(), getSubscription(business.id).catch(() => null), siteOrigin()]);
  const limit = seatLimit(sub?.plan, sub?.status);
  const used = 1 + crew.filter((c) => c.user_id || c.invite_token).length;
  const roleName = { worker: t.roleWorker, crew_lead: t.roleCrewLead, office: t.roleOffice };

  return (
    <main className="pb-6">
      {guide && <Guide kind="crew" t={t} lang={lang} serverVoice={voiceConfigured} />}
      <PageHeader title={t.scheduleTitle} />
      <CrewTabs t={t} at="team" />
      <div className="space-y-4 px-4">
        <p className="text-sm text-gray-700">{t.teamIntro}</p>
        <p className="rounded-xl bg-page px-3 py-2 text-sm font-medium text-muted" data-testid="team-seats">
          📱 {fill(t.teamSeats, used).replace("{max}", String(limit.seats))}
          {limit.extraAllowed && used >= limit.seats ? ` ${t.teamExtraSeat}` : ""}
        </p>
        {crew.length > 0 && (
          <ul className="space-y-2.5">
            {crew.map((c) => {
              const link = c.invite_token ? `${origin}/unirse/${c.invite_token}` : "";
              const invite = link ? fill(t.teamInviteMessage, c.name.split(" ")[0]).replace("{business}", business.name).replace("{link}", link) : "";
              const wa = link && c.phone ? shareLinks({ phone: c.phone, email: "" }, invite, business.name).whatsappHref : "";
              const sms = link && c.phone ? shareLinks({ phone: c.phone, email: "" }, invite, business.name).smsHref : "";
              return (
                <li key={c.id} className="card space-y-2" data-testid="crew-row">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">👷 {c.name}</p>
                      <p className="text-sm text-muted">{roleName[c.role]}{c.phone ? ` · ${c.phone}` : ""}</p>
                    </div>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${c.user_id ? "bg-brand-light text-brand-dark" : c.invite_token ? "bg-amber-100 text-amber-800" : "bg-page text-muted"}`}>
                      {c.user_id ? t.crewHasApp : c.invite_token ? t.crewInvited : t.crewNoApp}
                    </span>
                  </div>
                  {!c.user_id && !c.invite_token && (
                    <form action={inviteCrewMember}>
                      <input type="hidden" name="id" value={c.id} />
                      <button className="btn-secondary w-full" disabled={!canInvite(used, limit)}>📱 {t.crewInvite}</button>
                      {!canInvite(used, limit) && <p className="mt-1 text-xs text-muted">{t.teamFull}</p>}
                    </form>
                  )}
                  {link && !c.user_id && (
                    <div className="space-y-2">
                      <p className="text-xs text-muted">{t.crewInviteHelp}</p>
                      <div className="flex gap-2">
                        {wa && <a href={wa} target="_blank" rel="noreferrer" className="flex-1 rounded-xl bg-[#25d366] py-2.5 text-center text-sm font-bold text-white">WhatsApp</a>}
                        {sms && <a href={sms} className="flex-1 rounded-xl border border-line bg-white py-2.5 text-center text-sm font-bold">{t.text}</a>}
                      </div>
                      <input readOnly value={link} aria-label={t.crewInviteLink} data-testid="crew-invite-link" className="field-input text-xs" />
                    </div>
                  )}
                  <form action={updateCrewPay} className="flex flex-wrap items-center gap-2" data-testid="crew-pay-form">
                    <input type="hidden" name="id" value={c.id} />
                    <label htmlFor={`pay-${c.id}`} className="text-sm text-muted">{t.crewPay}</label>
                    <input id={`pay-${c.id}`} name="hourly" inputMode="decimal" className="field-input w-24 py-1.5"
                      defaultValue={rateCents(c) ? (rateCents(c) / 100).toFixed(2) : ""} placeholder="$0" />
                    <select name="pay_type" aria-label={t.crewPayType} defaultValue={isDaily(c) ? "daily" : "hourly"} className="field-input w-auto px-2 py-1.5">
                      <option value="hourly">{t.crewPerHour}</option>
                      <option value="daily">{t.crewPerDay}</option>
                    </select>
                    <button className="text-sm font-semibold text-brand">{t.save}</button>
                    {rateCents(c) > 0 && <span className="ml-auto text-xs text-muted">{formatMoney(rateCents(c), lang)}{isDaily(c) ? t.crewPerDayShort : "/h"}</span>}
                    {isDaily(c) && <p className="w-full text-xs text-muted">{t.crewDailyNote}</p>}
                  </form>
                  <form action={removeCrewMember}>
                    <input type="hidden" name="id" value={c.id} />
                    <button className="text-sm font-semibold text-red-600">{t.crewRemove}</button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
        {role === "owner" || role === "office" ? <AddCrewForm t={t} lang={lang} serverVoice={voiceConfigured} canAddOffice={role === "owner"} guided={guide} /> : null}
      </div>
    </main>
  );
}
