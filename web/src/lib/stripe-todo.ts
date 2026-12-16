// Turns Stripe's requirement codes (e.g. "person.documents.primary_verification")
// into plain words an owner understands, in Spanish or English.

type Words = { es: string; en: string };

// First match wins, so more specific patterns come first.
const RULES: [RegExp, Words][] = [
  [/additional_verification|additional_document/, { es: "Un segundo documento (por ejemplo, un recibo de luz o estado de cuenta con tu dirección)", en: "A second document (for example, a utility bill or bank statement with your address)" }],
  [/document|verification/, { es: "Una foto de tu identificación (licencia de manejo o pasaporte)", en: "A photo of your ID (driver's license or passport)" }],
  [/ssn|id_number/, { es: "Tu número de Seguro Social (SSN)", en: "Your Social Security number (SSN)" }],
  [/tax_id|\bein\b/, { es: "El número de impuestos de tu negocio (EIN)", en: "Your business tax number (EIN)" }],
  [/dob/, { es: "Tu fecha de nacimiento", en: "Your date of birth" }],
  [/external_account|bank_account|payout/, { es: "La cuenta de banco donde recibes tu dinero", en: "The bank account where you get paid" }],
  [/tos|terms/, { es: "Aceptar los términos de Stripe", en: "Accept Stripe's terms" }],
  [/representative|owners|directors|executives|relationship/, { es: "Datos del dueño o representante del negocio", en: "Details about the business owner or representative" }],
  [/address/, { es: "Una dirección", en: "An address" }],
  [/phone/, { es: "Un número de teléfono", en: "A phone number" }],
  [/email/, { es: "Un correo electrónico", en: "An email address" }],
  [/mcc|industry|product_description|business_profile\.url|\burl\b/, { es: "Qué hace tu negocio (tipo de trabajo o página web)", en: "What your business does (type of work or website)" }],
  [/name/, { es: "Un nombre (tuyo o del negocio)", en: "A name (yours or the business's)" }],
];

/** Plain-language version of one Stripe requirement. Unknown codes stay readable. */
export function friendlyTodo(item: string, lang: "es" | "en"): string {
  const key = item.toLowerCase();
  // Stripe sometimes already gives a sentence; keep it as is.
  if (/\s/.test(item.trim())) return item;
  for (const [pattern, words] of RULES) if (pattern.test(key)) return words[lang];
  return item.replace(/[._]+/g, " ").trim();
}

/** Friendly list without repeats (several codes can mean the same thing). */
export function friendlyTodos(items: string[], lang: "es" | "en"): string[] {
  return [...new Set(items.map((i) => friendlyTodo(i, lang)))];
}
