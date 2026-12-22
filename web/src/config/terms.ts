// ============================================================
//  TERMS: the words on the public /terms page, in both languages.
//  Twilio's A2P 10DLC review reads this page (and /privacy), so keep
//  the "Text messages" section: program name, what is sent, how
//  people sign up, frequency, rates, STOP and HELP, and support.
//  Change `termsUpdated` when the words change.
// ============================================================
import { brand } from "@/config/brand";
import type { Lang } from "@/lib/dictionary";

type Section = { heading: string; paragraphs?: string[]; bullets?: string[] };

export type TermsNote = { title: string; updatedLabel: string; intro: string; sections: Section[]; privacyLink: string };

/** Date of the last change, shown on the page (YYYY-MM-DD). */
export const termsUpdated = "2026-12-21";

const email = brand.contactEmail;
const phone = brand.contactPhone;

export const terms: Record<Lang, TermsNote> = {
  es: {
    title: "Términos de uso",
    updatedLabel: "Última actualización",
    intro: `Cuadrix es una app para dueños de negocios de oficios (pintura, cercas, jardinería, limpieza y otros) que les ayuda con presupuestos, trabajos, facturas y mensajes con sus clientes. Cuadrix es de Ames Capital Group LLC, una compañía de Nueva York. Estos términos cubren cuadrix.app y el programa de mensajes de texto de Cuadrix. Al usar Cuadrix, o al pedir textos de Cuadrix, usted acepta estos términos.`,
    sections: [
      {
        heading: "Mensajes de texto (SMS): «Textos de trabajos de Cuadrix»",
        paragraphs: [
          "Ames Capital Group LLC (Cuadrix) envía textos desde su número +1 (914) 647-6987 a los clientes de los negocios que usan Cuadrix, solo sobre su trabajo con ese negocio: presupuestos, facturas, recordatorios de pago, citas y respuestas del negocio. Cada texto dice el nombre del negocio, por ejemplo «Pintura López vía Cuadrix». No enviamos publicidad.",
        ],
        bullets: [
          "Cómo se inscribe: en la página de su presupuesto o factura, marque la casilla «Envíenme textos sobre este trabajo» (viene sin marcar) y confirme su número. Si nos escribe primero por texto, le contestamos por texto sobre ese trabajo.",
          "Cantidad: varía según el trabajo, normalmente unos pocos textos por trabajo.",
          "Pueden aplicar tarifas de mensajes y datos de su compañía de teléfono.",
          "Para dejar de recibir textos, responda STOP en cualquier momento. Le enviaremos un último texto confirmando y no le escribiremos más. Para volver a recibirlos, responda START.",
          `Para ayuda, responda HELP, escriba a ${email} o llame al ${phone}.`,
          "Las compañías de teléfono no son responsables de mensajes atrasados o no entregados.",
          "Su número y su permiso nunca se venden ni se comparten con terceros para su publicidad. Vea el aviso de privacidad.",
        ],
      },
      {
        heading: "Si usted es dueño de un negocio en Cuadrix",
        bullets: [
          "Use Cuadrix solo de forma legal y para su propio negocio.",
          "Escriba por el número de Cuadrix (WhatsApp o texto) solo a clientes que le dieron su número para hablar del trabajo, y solo sobre ese trabajo. No mande publicidad, cadenas ni mensajes que su cliente no pidió.",
          "Usted es responsable de sus precios, su trabajo y lo que acuerde con sus clientes. Los presupuestos, contratos y facturas son entre usted y su cliente; Cuadrix no es parte de ellos.",
          "Si alguien usa Cuadrix para molestar, engañar o enviar spam, podemos pausar su cuenta o sus mensajes.",
          "Si está en el programa piloto, su acuerdo piloto firmado también aplica. Si dicen cosas distintas, para usted manda el acuerdo piloto.",
        ],
      },
      {
        heading: "La app tal como está",
        paragraphs: [
          "Hacemos lo posible para que Cuadrix funcione bien, pero se ofrece tal como está y puede tener errores o pausas. Revise sus presupuestos y facturas antes de enviarlos. Hasta donde la ley lo permite, la responsabilidad de Ames Capital Group LLC se limita a lo que usted pagó a Cuadrix en los últimos 12 meses, o 100 dólares si no pagó nada.",
        ],
      },
      {
        heading: "Cambios, ley y contacto",
        paragraphs: [
          "Si cambiamos estos términos, cambiaremos la fecha de arriba y, si usa la app, se lo diremos ahí primero. Estos términos se rigen por las leyes del estado de Nueva York.",
          `Preguntas: ${email} o ${phone}. Ames Capital Group LLC.`,
        ],
      },
    ],
    privacyLink: "Aviso de privacidad",
  },
  en: {
    title: "Terms of use",
    updatedLabel: "Last updated",
    intro: `Cuadrix is an app for trade business owners (painting, fencing, landscaping, cleaning and more) that helps them with estimates, jobs, invoices and messages with their customers. Cuadrix is run by Ames Capital Group LLC, a New York company. These terms cover cuadrix.app and the Cuadrix text messaging program. By using Cuadrix, or by asking for texts from Cuadrix, you agree to these terms.`,
    sections: [
      {
        heading: "Text messages (SMS): \"Cuadrix job texts\"",
        paragraphs: [
          "Ames Capital Group LLC (Cuadrix) sends texts from its number +1 (914) 647-6987 to the customers of businesses that use Cuadrix, only about their job with that business: estimates, invoices, payment reminders, appointments and replies from the business. Each text names the business, for example \"Lopez Painting via Cuadrix\". We don't send marketing.",
        ],
        bullets: [
          "How to sign up: on your estimate or invoice page, check the box \"Text me about this job\" (it starts unchecked) and confirm your number. If you text us first, we reply by text about that job.",
          "Message frequency varies by job, usually a few texts per job.",
          "Message and data rates may apply.",
          "To stop getting texts, reply STOP at any time. We'll send one last text to confirm and won't text you again. To start again, reply START.",
          `For help, reply HELP, email ${email} or call ${phone}.`,
          "Carriers are not liable for delayed or undelivered messages.",
          "Your number and your consent are never sold or shared with third parties for their marketing. See the privacy note.",
        ],
      },
      {
        heading: "If you own a business on Cuadrix",
        bullets: [
          "Use Cuadrix only lawfully and for your own business.",
          "Message people through the Cuadrix number (WhatsApp or text) only if they gave you their number to talk about the job, and only about that job. Don't send marketing, chain messages or messages your customer didn't ask for.",
          "You are responsible for your prices, your work and what you agree with your customers. Estimates, contracts and invoices are between you and your customer; Cuadrix is not a party to them.",
          "If someone uses Cuadrix to harass, mislead or spam, we may pause their account or their messages.",
          "If you are in the pilot program, your signed pilot agreement also applies. If the two differ, the pilot agreement controls for you.",
        ],
      },
      {
        heading: "The app as it is",
        paragraphs: [
          "We work hard to keep Cuadrix running well, but it is provided as is and may have errors or pauses. Check your estimates and invoices before you send them. As far as the law allows, Ames Capital Group LLC's liability is limited to what you paid Cuadrix in the last 12 months, or $100 if you paid nothing.",
        ],
      },
      {
        heading: "Changes, law and contact",
        paragraphs: [
          "If we change these terms, we'll change the date above and, if you use the app, tell you there first. These terms are governed by the laws of the State of New York.",
          `Questions: ${email} or ${phone}. Ames Capital Group LLC.`,
        ],
      },
    ],
    privacyLink: "Privacy note",
  },
};
