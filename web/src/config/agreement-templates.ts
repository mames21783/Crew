// ============================================================
//  STARTER AGREEMENT: the text an owner starts from when they send their
//  own agreement to a customer. The owner edits it before sending. It is a
//  plain-language starting point, not legal advice: owners should check it
//  against their state's rules (for example, home improvement contract rules).
// ============================================================
import type { Lang } from "@/lib/dictionary";

export function starterAgreement(lang: Lang, f: { business: string; customer: string; address: string }) {
  const place = f.address || (lang === "es" ? "[dirección del trabajo]" : "[job address]");
  if (lang === "es") {
    return {
      title: "Acuerdo de servicio",
      body: [
        `Este acuerdo es entre ${f.business} ("el contratista") y ${f.customer} ("el cliente"), para el trabajo en ${place}.`,
        "1. El trabajo. [Describa el trabajo: qué se hace, qué materiales, qué no está incluido.]",
        "2. Precio y pagos. El precio total es $[total]. El cliente paga $[depósito] al firmar y el resto al terminar el trabajo.",
        "3. Cambios. Cualquier cambio del trabajo o del precio se acuerda por escrito con una orden de cambio firmada por los dos.",
        "4. Fechas. El trabajo empieza alrededor del [fecha] y debe terminar alrededor del [fecha], si el clima y los materiales lo permiten.",
        "5. Limpieza. El contratista deja el lugar limpio y se lleva la basura del trabajo al terminar.",
        "6. Garantía. El contratista garantiza su mano de obra por [1 año] desde que termina el trabajo.",
        "7. Cancelación. El cliente puede cancelar según lo permita la ley de su estado. Si cancela después de empezar, paga el trabajo hecho y los materiales comprados.",
        "8. Firma electrónica. Los dos aceptan firmar este acuerdo de forma electrónica. La firma y las iniciales electrónicas valen igual que en papel.",
      ].join("\n\n"),
    };
  }
  return {
    title: "Service agreement",
    body: [
      `This agreement is between ${f.business} ("the contractor") and ${f.customer} ("the customer"), for work at ${place}.`,
      "1. The work. [Describe the work: what is done, which materials, and what is not included.]",
      "2. Price and payments. The total price is $[total]. The customer pays $[deposit] when signing and the rest when the work is done.",
      "3. Changes. Any change to the work or the price is agreed in writing with a change order signed by both.",
      "4. Dates. Work starts around [date] and should finish around [date], weather and materials permitting.",
      "5. Cleanup. The contractor leaves the site clean and hauls away job debris when finished.",
      "6. Warranty. The contractor guarantees their workmanship for [1 year] after the work is finished.",
      "7. Cancelling. The customer can cancel as allowed by their state's law. If they cancel after work starts, they pay for work done and materials bought.",
      "8. Electronic signature. Both agree to sign this agreement electronically. Electronic signatures and initials count the same as on paper.",
    ].join("\n\n"),
  };
}
