// ============================================================
//  PRIVACY NOTE: the words on the /privacy page, in both languages.
//  Keep this in step with the pilot privacy note doc. If the app
//  starts using a new service, add it to `services` and change
//  `updated`.
// ============================================================
import type { Lang } from "@/lib/dictionary";

type Section = { heading: string; paragraphs?: string[]; bullets?: string[] };
type Service = { name: string; does: string; gets: string };

export type PrivacyNote = {
  title: string;
  updatedLabel: string;
  intro: string;
  sections: Section[];
  servicesHeading: string;
  servicesIntro: string;
  servicesColumns: [string, string, string];
  services: Service[];
  servicesAfter: string;
  moreSections: Section[];
  contactLabel: string;
  contactFallback: string;
};

/** Date of the last change, shown on the page (YYYY-MM-DD). */
export const privacyUpdated = "2026-12-20";

export const privacy: Record<Lang, PrivacyNote> = {
  es: {
    title: "Aviso de privacidad",
    updatedLabel: "Última actualización",
    intro:
      "Cuadrix es operado por Ames Capital Group LLC. Mantenemos privada su información y la de sus clientes. Nunca la vendemos y nunca la usamos para publicidad.",
    sections: [
      {
        heading: "Qué guardamos",
        bullets: [
          "Sobre usted: su nombre, correo, teléfono, nombre del negocio, oficios, idioma y su lista de precios.",
          "Sobre sus clientes: los nombres, teléfonos, correos, direcciones y notas que usted escribe.",
          "Sus presupuestos: partidas, precios, totales y estado (enviado, visto, aceptado o rechazado).",
          "Cuando su cliente responde un presupuesto: el nombre que escribe y si lo aceptó o rechazó.",
          "Sus facturas: partidas, totales y si están pagadas, cuándo y cómo. Nunca guardamos números de tarjeta ni de cuenta de banco.",
          "Su plan de Cuadrix y sus pagos del plan. La tarjeta la guarda Stripe, no nosotros.",
          "Cuando firma su acuerdo con Cuadrix en la app: el texto que firmó, su nombre, sus iniciales, su firma dibujada si la hace, la fecha y hora, su correo o teléfono de entrada, su dirección IP y el tipo de teléfono o navegador. Lo guardamos como prueba de la firma, para usted y para nosotros.",
          "Los mensajes que nos escribe en Ayuda y nuestras respuestas.",
          "Cuántas veces usa la IA y la voz, para saber lo que nos cuesta. No guardamos sus grabaciones.",
        ],
      },
      {
        heading: "Cómo la usamos",
        paragraphs: [
          "Solo para que la app funcione para usted: para que entre, guardar su trabajo, hacer presupuestos, mostrarle a su cliente su presupuesto y avisarle cuando responda. También podemos ver cómo se usa la app para arreglar errores y mejorarla. El equipo de Cuadrix puede entrar a su cuenta para ayudarle a configurarla o resolver un problema, y puede cambiar sus oficios, precios, clientes y presupuestos en borrador. Nunca ve ni cambia su dinero, su banco, su plan ni sus datos personales, y nunca envía nada a sus clientes. Cada visita y cada cambio quedan anotados, y usted los ve en Ajustes → Ayuda.",
        ],
      },
    ],
    servicesHeading: "Quién nos ayuda a operar la app",
    servicesIntro:
      "Usamos algunos servicios de confianza. Reciben solo lo que necesitan para hacer su trabajo y no pueden venderlo.",
    servicesColumns: ["Servicio", "Qué hace", "Qué recibe"],
    services: [
      { name: "Supabase", does: "Base de datos y códigos para entrar", gets: "Todo lo anterior, guardado de forma segura" },
      { name: "Vercel", does: "Aloja la app", gets: "Las páginas que usted abre" },
      {
        name: "Twilio",
        does: "Envía su código para entrar por mensaje de texto o WhatsApp, si usted elige recibirlo así",
        gets: "Su número de celular y el código. Si elige WhatsApp, el mensaje también pasa por WhatsApp (Meta).",
      },
      {
        name: "Anthropic (Claude)",
        does: "IA que prepara borradores de presupuestos",
        gets: "Lo que usted escribe o dice para ese presupuesto. No se usa para entrenar su IA.",
      },
      {
        name: "Deepgram",
        does: "Convierte su voz en texto",
        gets: "Su grabación de voz para esa sola solicitud. No se guarda para entrenamiento.",
      },
      {
        name: "Geoapify",
        does: "Sugiere direcciones completas mientras usted escribe la dirección de un cliente",
        gets: "Las letras que escribe en el campo de dirección, y la zona aproximada de su conexión para mostrar primero direcciones cercanas. No recibe el nombre ni el teléfono de su cliente.",
      },
      {
        name: "Stripe",
        does: "Procesa los pagos con tarjeta y banco, deposita el dinero en su cuenta y cobra su plan mensual",
        gets: "Sus datos para abrir su cuenta de Stripe, el total de cada factura y el correo de su cliente. Su cliente escribe su tarjeta o banco directo en Stripe.",
      },
    ],
    servicesAfter:
      "Cuando envía un presupuesto por WhatsApp, texto o correo, sale desde su propio teléfono, por esas apps.",
    moreSections: [
      {
        heading: "Sus clientes",
        paragraphs: [
          "Usted decide qué clientes agregar. Su cliente solo puede ver su propio presupuesto, con un enlace privado. No contactamos a sus clientes por nuestra cuenta.",
        ],
      },
      {
        heading: "Sus opciones",
        paragraphs: [
          "Puede ver, cambiar o borrar sus clientes y presupuestos en la app cuando quiera. Para recibir una copia de todos sus datos o borrar su cuenta, escríbanos. Los borramos en un plazo de 30 días. Un cliente que quiera que se borre su información puede pedírselo a usted o a nosotros.",
        ],
      },
      {
        heading: "Seguridad",
        paragraphs: [
          "Cada negocio solo puede ver su propia información. Los datos van cifrados cuando viajan y cuando se guardan. Ningún sistema es perfecto, así que si algo sale mal se lo diremos rápido.",
        ],
      },
      {
        heading: "Menores de edad",
        paragraphs: ["Cuadrix es para dueños de negocios. No es para personas menores de 18 años."],
      },
      {
        heading: "Cambios y preguntas",
        paragraphs: ["Si cambiamos este aviso, se lo diremos primero en la app."],
      },
    ],
    contactLabel: "Preguntas:",
    contactFallback: "Preguntas: escríbale a la persona de Cuadrix que lo invitó a la prueba.",
  },
  en: {
    title: "Privacy note",
    updatedLabel: "Last updated",
    intro:
      "Cuadrix is run by Ames Capital Group LLC. We keep your information and your customers' information private. We never sell it and never use it for ads.",
    sections: [
      {
        heading: "What we keep",
        bullets: [
          "About you: your name, email, phone, business name, trades, language and your price list.",
          "About your customers: the names, phone numbers, emails, addresses and notes you type in.",
          "Your estimates: line items, prices, totals and status (sent, viewed, accepted or declined).",
          "When your customer answers an estimate: the name they type and whether they accepted or declined.",
          "Your invoices: line items, totals, and whether, when and how they were paid. We never keep card or bank account numbers.",
          "Your Cuadrix plan and plan payments. Stripe keeps your card, not us.",
          "When you sign your agreement with Cuadrix in the app: the text you signed, your name, your initials, your drawn signature if you draw one, the date and time, your sign-in email or phone, your IP address and the kind of phone or browser. We keep it as proof of the signature, for you and for us.",
          "The messages you send us in Help, and our answers.",
          "How often you use the AI and voice features, so we know what they cost us. We don't keep your recordings.",
        ],
      },
      {
        heading: "How we use it",
        paragraphs: [
          "Only to run the app for you: to sign you in, save your work, make estimates, show your customer their estimate and tell you when they answer. We may also look at how the app is used to fix bugs and make it better. The Cuadrix team can open your account to help you set it up or fix a problem, and can change your trades, prices, customers and draft estimates. It never sees or changes your money, bank, plan or personal details, and never sends anything to your customers. Every visit and change is recorded, and you can see them in Settings → Help.",
        ],
      },
    ],
    servicesHeading: "Who helps us run the app",
    servicesIntro:
      "We use a few trusted services. They get only what they need to do their job, and they are not allowed to sell it.",
    servicesColumns: ["Service", "What it does", "What it gets"],
    services: [
      { name: "Supabase", does: "Database and sign-in codes", gets: "Everything above, stored securely" },
      { name: "Vercel", does: "Hosts the app", gets: "Pages you open" },
      {
        name: "Twilio",
        does: "Sends your sign-in code by text message or WhatsApp, if you choose to get it that way",
        gets: "Your cell number and the code. If you choose WhatsApp, the message also goes through WhatsApp (Meta).",
      },
      {
        name: "Anthropic (Claude)",
        does: "AI that drafts estimates",
        gets: "What you type or say for that estimate. It is not used to train their AI.",
      },
      {
        name: "Deepgram",
        does: "Turns your voice into text",
        gets: "Your voice recording for that one request. It is not kept for training.",
      },
      {
        name: "Geoapify",
        does: "Suggests full addresses while you type a customer's address",
        gets: "What you type in the address box, and the rough area of your connection so nearby addresses come first. It does not get your customer's name or phone.",
      },
      {
        name: "Stripe",
        does: "Processes card and bank payments, deposits the money in your account, and charges your monthly plan",
        gets: "Your details to open your Stripe account, each invoice total and your customer's email. Your customer types their card or bank details straight into Stripe.",
      },
    ],
    servicesAfter: "When you send an estimate by WhatsApp, text or email, it goes from your own phone, through those apps.",
    moreSections: [
      {
        heading: "Your customers",
        paragraphs: [
          "You decide which customers to add. Your customer can see only their own estimate, through a private link. We don't contact your customers for our own reasons.",
        ],
      },
      {
        heading: "Your choices",
        paragraphs: [
          "You can see, change or delete your customers and estimates in the app at any time. To get a copy of all your data or to delete your account, write to us. We delete it within 30 days. A customer who wants their information removed can ask you or us.",
        ],
      },
      {
        heading: "Keeping it safe",
        paragraphs: [
          "Each business can see only its own information. Data is encrypted while it travels and while it's stored. No system is perfect, so if something goes wrong we will tell you quickly.",
        ],
      },
      {
        heading: "Children",
        paragraphs: ["Cuadrix is for business owners. It is not meant for anyone under 18."],
      },
      {
        heading: "Changes and questions",
        paragraphs: ["If we change this note, we'll tell you in the app first."],
      },
    ],
    contactLabel: "Questions:",
    contactFallback: "Questions: write to the Cuadrix person who invited you to the pilot.",
  },
};
