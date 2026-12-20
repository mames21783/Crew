import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { brand } from "@/config/brand";
import { pilotAgreement, pilotVersion, type FilledAgreement } from "@/config/pilot-agreement";
import type { Lang } from "@/lib/dictionary";
import { deviceLabel, esignConsent, longDate, stampET } from "@/lib/esign/common";
import { buildSignedPdf, type PdfParagraph } from "@/lib/esign/pdf";
import { sha256 as sha256Hex } from "@/lib/esign/server";

export type PilotAgreementRow = {
  id: string;
  business_id: string;
  kind: "pilot";
  version: string;
  language: Lang;
  body: string;
  body_sha256: string;
  owner_name: string;
  business_name: string;
  start_date: string;
  privacy_version: string;
  owner_consent_at: string;
  owner_initials: string;
  owner_initialed: { clause: number; at: string }[];
  owner_sign_name: string;
  owner_signature_png: string;
  owner_signed_at: string;
  owner_email: string;
  owner_ip: string;
  owner_user_agent: string;
  cuadrix_sign_name: string;
  cuadrix_title: string;
  cuadrix_signature_png: string;
  cuadrix_signed_at: string | null;
  cuadrix_email: string;
  cuadrix_ip: string;
  cuadrix_user_agent: string;
  status: "owner_signed" | "complete" | "void";
  created_at: string;
};

export type AgreementEvent = {
  id: number;
  event: string;
  actor: "owner" | "cuadrix";
  detail: string;
  email: string;
  ip: string;
  user_agent: string;
  created_at: string;
};

/** The business's live pilot agreement, null if none, or "missing" when the 0014 setup file isn't run yet. */
export async function loadPilotAgreement(db: SupabaseClient, businessId: string): Promise<PilotAgreementRow | null | "missing"> {
  const { data, error } = await db
    .from("cuadrix_agreements")
    .select("*")
    .eq("business_id", businessId)
    .eq("kind", "pilot")
    .neq("status", "void")
    .maybeSingle();
  if (error) {
    console.error("loadPilotAgreement failed", error.message);
    return "missing";
  }
  return (data as PilotAgreementRow) ?? null;
}

/** The signing record of one agreement, oldest first. */
export async function loadAgreementEvents(db: SupabaseClient, agreementId: string): Promise<AgreementEvent[]> {
  const { data } = await db
    .from("cuadrix_agreement_events")
    .select("id, event, actor, detail, email, ip, user_agent, created_at")
    .eq("agreement_id", agreementId)
    .order("created_at", { ascending: true })
    .limit(200);
  return (data ?? []) as AgreementEvent[];
}

/** The agreement's words with the owner's details filled in, as signed. */
export function filledFor(row: Pick<PilotAgreementRow, "owner_name" | "business_name" | "start_date">, lang: Lang): FilledAgreement {
  const start = new Date(`${row.start_date}T12:00:00Z`);
  return pilotAgreement(lang, { ownerName: row.owner_name, businessName: row.business_name, startDate: longDate(start, lang) });
}

const EVENT_WORDS: Record<Lang, Record<string, string>> = {
  es: {
    opened: "abrió el acuerdo", consented: "aceptó firmar de forma electrónica", initialed: "puso sus iniciales",
    signed: "firmó", countersigned: "firmó (contrafirma)", downloaded: "descargó el PDF", voided: "anuló el acuerdo",
  },
  en: {
    opened: "opened the agreement", consented: "agreed to sign electronically", initialed: "initialed",
    signed: "signed", countersigned: "counter-signed", downloaded: "downloaded the PDF", voided: "voided the agreement",
  },
};

/** Turns the stored plain text (see agreementText) back into title, parties, clauses and closing. */
export function parseStored(body: string): FilledAgreement {
  const lines = body.split("\n");
  const clauses: FilledAgreement["clauses"] = [];
  const rest: string[] = [];
  for (const line of lines.slice(1)) {
    const m = /^(\d+)\. (.+?\.) (.*)$/.exec(line);
    if (m) clauses.push({ n: Number(m[1]), heading: m[2], body: m[3] });
    else if (line.trim()) rest.push(line);
  }
  return { title: lines[0] ?? "", parties: rest[0] ?? "", clauses, closing: rest.slice(1).join("\n") };
}

/** The signed PDF: agreement, initials, both signatures and the signing record. */
export async function pilotAgreementPdf(row: PilotAgreementRow, events: AgreementEvent[]): Promise<Uint8Array> {
  const lang = row.language;
  const es = lang === "es";
  // Always print the exact words that were signed (stored with the agreement), not today's wording.
  const filled = parseStored(row.body);
  const sameWords = sha256Hex(row.body) === row.body_sha256;
  const initialAt = new Map(row.owner_initialed.map((i) => [i.clause, i.at]));
  const para = (f: FilledAgreement, withInitials: boolean): PdfParagraph[] =>
    f.clauses.map((c) => ({
      lead: `${c.n}. ${c.heading}`,
      text: c.body,
      initials: withInitials && initialAt.has(c.n)
        ? { initials: row.owner_initials, label: stampET(initialAt.get(c.n)!, lang).replace(/, \d+:\d+:\d+.*$/, "") }
        : null,
    }));

  const ownerLabel = es ? "EL DUEÑO" : "OWNER";
  const cuadrixLabel = `CUADRIX (${brand.company.toUpperCase()})`;
  const relevant = events.filter((e) => e.event !== "opened" || e.created_at <= row.owner_signed_at);
  const appendixFilled = es && row.version === pilotVersion ? filledFor(row, "en") : null;

  return buildSignedPdf({
    title: filled.title,
    intro: filled.parties,
    paragraphs: para(filled, true),
    closing: filled.closing,
    signers: [
      {
        label: ownerLabel,
        name: row.owner_sign_name,
        title: row.business_name,
        signedAt: `${es ? "Firmado" : "Signed"} ${stampET(row.owner_signed_at, lang)}`,
        png: row.owner_signature_png,
      },
      {
        label: cuadrixLabel,
        name: row.cuadrix_sign_name || "—",
        title: row.cuadrix_title,
        signedAt: row.cuadrix_signed_at ? `${es ? "Firmado" : "Signed"} ${stampET(row.cuadrix_signed_at, lang)}` : "",
        png: row.cuadrix_signed_at ? row.cuadrix_signature_png : "",
        waiting: es ? "Falta la firma de Cuadrix" : "Waiting for Cuadrix to sign",
      },
    ],
    record: {
      heading: es ? "Registro de firma electrónica" : "Electronic signing record",
      rows: [
        [es ? "Documento" : "Document", `${filled.title} (${es ? "versión" : "version"} ${row.version})`],
        [es ? "Número" : "Document ID", row.id],
        [es ? "Estado" : "Status", row.status === "complete" ? (es ? "Firmado por las dos partes" : "Signed by both parties") : (es ? "Falta la firma de Cuadrix" : "Waiting for Cuadrix's signature")],
        [es ? "Huella SHA-256" : "SHA-256 fingerprint", `${row.body_sha256}${sameWords ? (es ? " (coincide)" : " (matches)") : es ? " (NO COINCIDE: el texto cambió)" : " (DOES NOT MATCH: the text changed)"}`],
        [es ? "Dueño" : "Owner", `${row.owner_sign_name} · ${row.owner_email || "—"} · ${es ? "iniciales" : "initials"} ${row.owner_initials}`],
        [es ? "Firma del dueño" : "Owner signed", `${stampET(row.owner_signed_at, lang)} · ${row.owner_signature_png ? (es ? "dibujada y nombre escrito" : "drawn and typed name") : (es ? "nombre escrito" : "typed name")} · IP ${row.owner_ip || "?"} · ${deviceLabel(row.owner_user_agent)}`],
        ...(row.cuadrix_signed_at
          ? [[es ? "Firma de Cuadrix" : "Cuadrix signed", `${row.cuadrix_sign_name}${row.cuadrix_title ? `, ${row.cuadrix_title}` : ""} · ${row.cuadrix_email} · ${stampET(row.cuadrix_signed_at, lang)} · IP ${row.cuadrix_ip || "?"} · ${deviceLabel(row.cuadrix_user_agent)}`] as [string, string]]
          : []),
        [es ? "Aviso de privacidad" : "Privacy note", `${es ? "mostrado, versión" : "shown, version"} ${row.privacy_version || "—"}`],
        [es ? "Consentimiento" : "E-sign consent", `${stampET(row.owner_consent_at, lang)}: "${esignConsent(lang)}"`],
      ],
      eventsHeading: es ? "Pasos" : "Steps",
      events: relevant.map((e) => ({
        at: stampET(e.created_at, lang),
        who: e.actor === "owner" ? (row.owner_sign_name || ownerLabel) : "Cuadrix",
        what: `${EVENT_WORDS[lang][e.event] ?? e.event}${e.detail ? ` (${e.detail})` : ""}`,
        ip: e.ip,
        device: deviceLabel(e.user_agent),
      })),
      note: es
        ? "Las horas son de Nueva York (ET), tomadas por el servidor de Cuadrix. La huella SHA-256 es del texto exacto que se firmó; si alguien cambiara una sola letra, la huella sería otra. Plantilla en lenguaje sencillo, no es asesoría legal."
        : "Times are New York time (ET), taken by Cuadrix's server. The SHA-256 fingerprint is of the exact text that was signed; changing a single letter would change it. Plain-language template, not legal advice.",
    },
    appendix: appendixFilled
      ? { heading: "English version (controls if the two differ). For reference; initials and signatures are on the Spanish version above.", title: appendixFilled.title, intro: appendixFilled.parties, paragraphs: para(appendixFilled, false), closing: appendixFilled.closing }
      : undefined,
    footer: `${filled.title} · ${row.id}`,
  });
}
