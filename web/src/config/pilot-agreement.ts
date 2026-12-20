// ============================================================
//  PILOT AGREEMENT: the words owners sign in the app (Ajustes → Acuerdo).
//  Keep in step with the "Cuadrix pilot agreement and privacy note" doc.
//  If you change the wording, change `pilotVersion` too: agreements already
//  signed keep the exact words they were signed with.
//  Plain-language template, not legal advice.
// ============================================================
import { brand } from "@/config/brand";
import type { Lang } from "@/lib/dictionary";

export const pilotVersion = "2026-12-20";

export type Clause = { n: number; heading: string; body: string; initial?: boolean };

export type FilledAgreement = {
  title: string;
  parties: string;
  clauses: Clause[];
  closing: string;
};

export type AgreementFill = { ownerName: string; businessName: string; startDate: string };

function contactLine(lang: Lang) {
  const phone = brand.contactPhone.trim();
  if (lang === "es") return `Escriba a ${brand.contactEmail}${phone ? ` o llame o mande texto al ${phone}` : ""}.`;
  return `Write to ${brand.contactEmail}${phone ? ` or call or text ${phone}` : ""}.`;
}

/** The agreement with the owner's name, business and start date filled in. */
export function pilotAgreement(lang: Lang, f: AgreementFill): FilledAgreement {
  if (lang === "es") {
    return {
      title: "Acuerdo de Prueba Piloto de Cuadrix",
      parties: `Este acuerdo es entre ${brand.company}, que opera como Cuadrix ("Cuadrix") y ${f.ownerName} de ${f.businessName} ("usted"). Empieza el ${f.startDate}.`,
      clauses: [
        { n: 1, heading: "Qué es la prueba.", body: "Usted usa la app Cuadrix para hacer presupuestos, guardar sus clientes y enviarles su trabajo. A cambio, nos dice qué funciona y qué no." },
        { n: 2, heading: "Es gratis.", body: "No paga nada durante la prueba. No necesita tarjeta de crédito. Si más adelante empezamos a cobrar, le diremos el precio por escrito primero y usted decide si sigue usándola. Nunca le cobraremos de forma automática." },
        { n: 3, heading: "Es una versión de prueba.", body: "La app todavía se está construyendo. Puede tener errores, dejar de funcionar por un rato o cambiar. Revise siempre los precios y totales de un presupuesto antes de enviarlo. Usted es responsable de los precios y condiciones que da a sus clientes.", initial: true },
        { n: 4, heading: "Sus comentarios.", body: "Nos gustaría hablar brevemente con usted después de la primera semana, y que nos avise cuando algo falle o no se entienda. Podemos usar sus ideas para mejorar la app sin pagar por ellas." },
        { n: 5, heading: "Su información y la de sus clientes.", body: "Los datos de su negocio y los nombres, teléfonos, direcciones y presupuestos de sus clientes son suyos. Los mantenemos privados, los usamos solo para que la app funcione para usted, y nunca los vendemos ni los usamos para publicidad. El aviso de privacidad completo explica cómo." },
        { n: 6, heading: "Úsela con honestidad.", body: "Agregue solo clientes con los que de verdad trabaja, y envíeles solo mensajes sobre su trabajo." },
        { n: 7, heading: "Terminar.", body: "Puede dejar la prueba en cualquier momento, por cualquier motivo, con solo avisarnos. Nosotros también podemos terminar la prueba con aviso. En los dos casos, si lo pide, le enviamos una copia de sus clientes y presupuestos y luego borramos sus datos en un plazo de 30 días." },
        { n: 8, heading: "Sin garantías.", body: `Como la app es gratis y está en prueba, se ofrece "tal como está". En la medida que la ley lo permita, Cuadrix no es responsable por trabajo perdido, trabajos perdidos u otras pérdidas por usarla, y nuestra responsabilidad total tiene un límite de $100.`, initial: true },
        { n: 9, heading: "Firma electrónica.", body: "Los dos aceptamos firmar este acuerdo de forma electrónica. Una firma o unas iniciales electrónicas en este acuerdo valen igual que en papel. Puede pedirnos una copia en papel gratis cuando quiera.", initial: true },
        { n: 10, heading: "Preguntas.", body: contactLine("es") },
      ],
      closing: "Si esta versión y la versión en inglés no coinciden, manda la versión en inglés.",
    };
  }
  return {
    title: "Cuadrix Pilot Agreement",
    parties: `This agreement is between ${brand.company}, doing business as Cuadrix ("Cuadrix") and ${f.ownerName} of ${f.businessName} ("you"). It starts on ${f.startDate}.`,
    clauses: [
      { n: 1, heading: "What the pilot is.", body: "You get to use the Cuadrix app to make estimates, keep customers and send work to your customers. In return, you tell us what works and what doesn't." },
      { n: 2, heading: "It's free.", body: "You pay nothing during the pilot. You don't need a credit card. If we later start charging, we will tell you the price in writing first, and you decide whether to keep using it. You will never be charged automatically." },
      { n: 3, heading: "It's a test version.", body: "The app is still being built. It may have bugs, stop working for a while, or change. Always check an estimate's prices and totals before you send it. You are responsible for the prices and terms you give your customers.", initial: true },
      { n: 4, heading: "Your feedback.", body: "We'd like a short check-in after your first week and to hear from you when something breaks or is confusing. We can use your ideas to improve the app without paying for them." },
      { n: 5, heading: "Your information and your customers' information.", body: "Your business data and your customers' names, phone numbers, addresses and estimates belong to you. We keep them private, use them only to run the app for you, and never sell them or use them for advertising. The full privacy note explains how." },
      { n: 6, heading: "Use it honestly.", body: "Only add customers you really work with, and only send them messages about your work." },
      { n: 7, heading: "Stopping.", body: "You can stop at any time, for any reason, by telling us. We can also end the pilot with notice. Either way, if you ask, we will send you a copy of your customers and estimates and then delete your data within 30 days." },
      { n: 8, heading: "No guarantees.", body: `Because the app is free and still being tested, it is provided "as is." To the extent the law allows, Cuadrix is not responsible for lost work, lost jobs or other losses from using it, and our total responsibility is limited to $100.`, initial: true },
      { n: 9, heading: "Electronic signature.", body: "We both agree to sign this agreement electronically. An electronic signature or initials on this agreement count the same as on paper. You can ask us for a free paper copy at any time.", initial: true },
      { n: 10, heading: "Questions.", body: contactLine("en") },
    ],
    closing: "Both languages say the same thing. If they ever differ, the English version controls.",
  };
}

/** The agreement as plain text: exactly what is stored and fingerprinted when the owner signs. */
export function agreementText(a: FilledAgreement): string {
  return [a.title, "", a.parties, "", ...a.clauses.map((c) => `${c.n}. ${c.heading} ${c.body}`), "", a.closing].join("\n");
}

/** The clause numbers the owner initials. */
export function initialClauses(a: FilledAgreement): number[] {
  return a.clauses.filter((c) => c.initial).map((c) => c.n);
}
