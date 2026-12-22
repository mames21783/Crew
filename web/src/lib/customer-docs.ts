import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { customerText } from "@/lib/estimate-text";
import { deviceLabel, esignConsent, sections, stampET } from "@/lib/esign/common";
import { buildSignedPdf, type PdfParagraph } from "@/lib/esign/pdf";
import { sha256 } from "@/lib/esign/server";
import { formatMoney } from "@/lib/money";
import { formatPhone } from "@/lib/phone";

// Change orders and owners' own agreements, signed by their customers on the phone.

export type DocKind = "change_order" | "agreement";
export type DocStatus = "sent" | "signed" | "complete" | "declined" | "void";

export type CustomerDoc = {
  id: string;
  business_id: string;
  customer_id: string;
  estimate_id: string | null;
  kind: DocKind;
  title: string;
  body: string;
  initial_each: boolean;
  amount_cents: number | null;
  new_total_cents: number | null;
  public_token: string;
  status: DocStatus;
  language: "en" | "es";
  viewed_at: string | null;
  body_sha256: string;
  signer_name: string;
  signer_initials: string;
  initialed: { part: number; at: string }[];
  signature_png: string;
  consent_at: string | null;
  signed_at: string | null;
  signer_ip: string;
  signer_user_agent: string;
  in_person: boolean;
  declined_at: string | null;
  owner_sign_name: string;
  owner_signature_png: string;
  owner_signed_at: string | null;
  owner_email: string;
  owner_ip: string;
  owner_user_agent: string;
  created_at: string;
  customers: { name: string; phone: string; email: string; address: string; language: "en" | "es" } | null;
  estimates: { number: number; title: string } | null;
  businesses: { name: string; phone: string } | null;
};

export type DocEvent = { id: number; event: string; actor: "customer" | "owner"; detail: string; ip: string; user_agent: string; created_at: string };

export const DOC_FIELDS = "*, customers (name, phone, email, address, language), estimates (number, title), businesses (name, phone)";

function one<T>(v: T | T[] | null | undefined): T | null {
  return Array.isArray(v) ? (v[0] ?? null) : (v ?? null);
}

export function toDoc(row: Record<string, unknown>): CustomerDoc {
  return {
    ...(row as unknown as CustomerDoc),
    customers: one(row.customers as CustomerDoc["customers"]),
    estimates: one(row.estimates as CustomerDoc["estimates"]),
    businesses: one(row.businesses as CustomerDoc["businesses"]),
    initialed: Array.isArray(row.initialed) ? (row.initialed as CustomerDoc["initialed"]) : [],
  };
}

export const validToken = (token: string) => /^[0-9a-f]{32,128}$/.test(token);

/** The document behind a customer's link (server key: the customer isn't signed in). */
export async function docByToken(db: SupabaseClient, token: string): Promise<CustomerDoc | null> {
  if (!validToken(token)) return null;
  const { data, error } = await db.from("customer_documents").select(DOC_FIELDS).eq("public_token", token).maybeSingle();
  if (error) {
    console.error("docByToken failed", error.message);
    return null;
  }
  return data ? toDoc(data) : null;
}

export async function docEvents(db: SupabaseClient, id: string): Promise<DocEvent[]> {
  const { data } = await db.from("customer_document_events").select("id, event, actor, detail, ip, user_agent, created_at")
    .eq("document_id", id).order("created_at", { ascending: true }).limit(300);
  return (data ?? []) as DocEvent[];
}

/** The parts the customer initials: each section (agreements) or the price change (change orders, part 0). */
export function initialParts(doc: Pick<CustomerDoc, "kind" | "body" | "initial_each">): number[] {
  if (!doc.initial_each) return [];
  if (doc.kind === "change_order") return [0];
  return sections(doc.body).map((_, i) => i + 1);
}

/** Exactly what the customer signs, as plain text. Its SHA-256 is kept when they sign. */
export function canonicalText(doc: CustomerDoc): string {
  const w = customerText[doc.language];
  const lines = [
    doc.title,
    `${doc.kind === "change_order" ? w.changeOrder : w.agreement} · ${doc.businesses?.name ?? ""} · ${w.forJob}: ${doc.customers?.name ?? ""}`,
  ];
  if (doc.estimates) lines.push(`${w.estimate} #${doc.estimates.number}${doc.estimates.title ? `: ${doc.estimates.title}` : ""}`);
  lines.push("", ...sections(doc.body).flatMap((s) => [s, ""]));
  if (doc.kind === "change_order" && doc.amount_cents !== null) {
    lines.push(`${w.priceChange}: ${signedMoney(doc.amount_cents, doc.language)}`);
    if (doc.new_total_cents !== null) lines.push(`${w.newTotal}: ${formatMoney(doc.new_total_cents, doc.language)}`);
  }
  return lines.join("\n").trim();
}

export function signedMoney(cents: number, lang: "en" | "es") {
  return `${cents < 0 ? "−" : "+"}${formatMoney(Math.abs(cents), lang)}`;
}

export const docFingerprint = (doc: CustomerDoc) => sha256(canonicalText(doc));

/** Who the customer contacts about the e-sign consent: the business. */
export function businessContact(doc: CustomerDoc) {
  const b = doc.businesses;
  return b ? `${b.name}${b.phone ? ` (${formatPhone(b.phone)})` : ""}` : "";
}

/** A document's title as the owner reads it. Change orders are titled by Cuadrix; an agreement's title is what they typed. */
export function ownerDocTitle(doc: Pick<CustomerDoc, "kind" | "title">, lang: "en" | "es") {
  const m = doc.kind === "change_order" && doc.title.match(/^\D+ (\d+) · \D+ #(\d+)$/);
  return m ? `${customerText[lang].changeOrder} ${m[1]} · ${customerText[lang].estimate} #${m[2]}` : doc.title;
}

export const EVENT_WORDS: Record<"en" | "es", Record<string, string>> = {
  es: {
    created: "creó el documento", opened: "abrió el documento", consented: "aceptó firmar de forma electrónica",
    initialed: "puso sus iniciales", signed: "firmó", declined: "no lo aceptó", countersigned: "firmó (contrafirma)",
    downloaded: "descargó el PDF", voided: "canceló el documento",
  },
  en: {
    created: "created the document", opened: "opened the document", consented: "agreed to sign electronically",
    initialed: "initialed", signed: "signed", declined: "declined", countersigned: "counter-signed",
    downloaded: "downloaded the PDF", voided: "cancelled the document",
  },
};

/** The signed PDF, in the customer's language. */
export async function customerDocPdf(doc: CustomerDoc, events: DocEvent[]): Promise<Uint8Array> {
  const lang = doc.language;
  const es = lang === "es";
  const w = customerText[lang];
  const business = doc.businesses?.name ?? "";
  const customer = doc.customers?.name ?? "";
  const initialAt = new Map(doc.initialed.map((i) => [i.part, i.at]));
  const stamp = (part: number) => initialAt.has(part)
    ? { initials: doc.signer_initials, label: stampET(initialAt.get(part)!, lang).replace(/, \d+:\d+:\d+.*$/, "") }
    : null;
  const paragraphs: PdfParagraph[] = sections(doc.body).map((text, i) => ({ text, initials: doc.kind === "agreement" ? stamp(i + 1) : null }));
  if (doc.kind === "change_order" && doc.amount_cents !== null) {
    paragraphs.push({
      lead: `${w.priceChange}:`,
      text: `${signedMoney(doc.amount_cents, lang)}${doc.new_total_cents !== null ? `. ${w.newTotal}: ${formatMoney(doc.new_total_cents, lang)}` : ""}`,
      initials: stamp(0),
    });
  }
  const matches = doc.body_sha256 && docFingerprint(doc) === doc.body_sha256;
  const who = (e: DocEvent) => (e.actor === "customer" ? customer : business);

  return buildSignedPdf({
    title: doc.title,
    intro: [
      `${doc.kind === "change_order" ? w.changeOrder : w.agreement} · ${business}${doc.businesses?.phone ? ` · ${formatPhone(doc.businesses.phone)}` : ""}`,
      `${w.forJob}: ${customer}${doc.customers?.address ? `, ${doc.customers.address}` : ""}`,
      doc.estimates ? `${w.estimate} #${doc.estimates.number}${doc.estimates.title ? `: ${doc.estimates.title}` : ""}` : "",
    ].filter(Boolean).join("\n"),
    paragraphs,
    signers: [
      {
        label: (es ? "EL CLIENTE" : "CUSTOMER"),
        name: doc.signer_name || customer,
        signedAt: doc.signed_at ? `${es ? "Firmado" : "Signed"} ${stampET(doc.signed_at, lang)}` : "",
        png: doc.signed_at ? doc.signature_png : "",
        waiting: es ? "Falta la firma del cliente" : "Waiting for the customer",
      },
      {
        label: business.toUpperCase(),
        name: doc.owner_sign_name || business,
        signedAt: doc.owner_signed_at ? `${es ? "Firmado" : "Signed"} ${stampET(doc.owner_signed_at, lang)}` : "",
        png: doc.owner_signed_at ? doc.owner_signature_png : "",
        waiting: es ? "Falta la firma del negocio" : "Waiting for the business",
      },
    ],
    record: {
      heading: es ? "Registro de firma electrónica" : "Electronic signing record",
      rows: [
        [es ? "Documento" : "Document", doc.title],
        [es ? "Número" : "Document ID", doc.id],
        [es ? "Estado" : "Status", doc.status === "complete" ? (es ? "Firmado por las dos partes" : "Signed by both parties")
          : doc.status === "signed" ? (es ? "Firmado por el cliente" : "Signed by the customer")
          : doc.status === "declined" ? (es ? "No aceptado" : "Declined") : doc.status === "void" ? (es ? "Cancelado" : "Cancelled")
          : (es ? "Esperando firma" : "Waiting for signature")],
        ...(doc.body_sha256 ? [[es ? "Huella SHA-256" : "SHA-256 fingerprint", `${doc.body_sha256} ${matches ? (es ? "(coincide)" : "(matches)") : (es ? "(NO COINCIDE)" : "(DOES NOT MATCH)")}`] as [string, string]] : []),
        ...(doc.signed_at ? [[es ? "Firma del cliente" : "Customer signed", `${doc.signer_name} · ${es ? "iniciales" : "initials"} ${doc.signer_initials || "—"} · ${stampET(doc.signed_at, lang)} · ${doc.in_person ? (es ? "en persona, en el teléfono del negocio" : "in person, on the business's phone") : (es ? "desde su enlace privado" : "from their private link")} · IP ${doc.signer_ip || "?"} · ${deviceLabel(doc.signer_user_agent)}`] as [string, string]] : []),
        ...(doc.owner_signed_at ? [[es ? "Firma del negocio" : "Business signed", `${doc.owner_sign_name} · ${doc.owner_email} · ${stampET(doc.owner_signed_at, lang)} · IP ${doc.owner_ip || "?"} · ${deviceLabel(doc.owner_user_agent)}`] as [string, string]] : []),
        ...(doc.consent_at ? [[es ? "Consentimiento" : "E-sign consent", `${stampET(doc.consent_at, lang)}: "${esignConsent(lang, businessContact(doc))}"`] as [string, string]] : []),
      ],
      eventsHeading: es ? "Pasos" : "Steps",
      events: events.map((e) => ({
        at: stampET(e.created_at, lang),
        who: who(e),
        what: `${EVENT_WORDS[lang][e.event] ?? e.event}${e.detail ? ` (${e.detail})` : ""}`,
        ip: e.ip,
        device: deviceLabel(e.user_agent),
      })),
      note: es
        ? `Horas de Nueva York (ET), tomadas por el servidor de Cuadrix, la app que ${business} usa para sus documentos. La huella SHA-256 es del texto exacto que se firmó. Cuadrix no es parte de este acuerdo y no da asesoría legal.`
        : `New York times (ET), taken by the server of Cuadrix, the app ${business} uses for its paperwork. The SHA-256 fingerprint is of the exact text that was signed. Cuadrix is not a party to this agreement and does not give legal advice.`,
    },
    footer: `${doc.title} · ${doc.id}`,
  });
}

export type DocSummary = Pick<CustomerDoc, "id" | "kind" | "title" | "status" | "amount_cents" | "signer_name" | "signed_at" | "created_at" | "language">;

/** A customer's or a job's documents, newest first. Empty if 0018 isn't run yet. */
export async function listDocs(db: SupabaseClient, by: { customerId?: string; estimateId?: string }): Promise<DocSummary[]> {
  let q = db.from("customer_documents").select("id, kind, title, status, amount_cents, signer_name, signed_at, created_at, language")
    .order("created_at", { ascending: false }).limit(50);
  if (by.customerId) q = q.eq("customer_id", by.customerId);
  if (by.estimateId) q = q.eq("estimate_id", by.estimateId);
  const { data, error } = await q;
  if (error) return [];
  return (data ?? []) as DocSummary[];
}
