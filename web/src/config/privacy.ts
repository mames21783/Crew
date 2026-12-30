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
export const privacyUpdated = "2026-12-28";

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
          "Las fotos y medidas que usted agrega a un presupuesto. Se guardan en privado; su cliente solo ve las que usted deja marcadas para él, por un enlace que vence en una hora.",
          "Cuando su cliente responde un presupuesto: el nombre que escribe, si lo aceptó o rechazó y, si lo acepta, su firma electrónica.",
          "Las órdenes de cambio y acuerdos que usted envía para firmar. Cuando su cliente (o usted) firma: el nombre, las iniciales, la firma dibujada si la hace, la fecha y hora, la dirección IP y el tipo de teléfono o navegador, como prueba de la firma.",
          "Sus facturas: partidas, totales y si están pagadas, cuándo y cómo. Nunca guardamos números de tarjeta ni de cuenta de banco.",
          "Su plan de Cuadrix y sus pagos del plan. La tarjeta la guarda Stripe, no nosotros.",
          "Cuando firma su acuerdo con Cuadrix en la app: el texto que firmó, su nombre, sus iniciales, su firma dibujada si la hace, la fecha y hora, su correo o teléfono de entrada, su dirección IP y el tipo de teléfono o navegador. Lo guardamos como prueba de la firma, para usted y para nosotros.",
          "Los mensajes de WhatsApp y de texto (SMS) entre usted y sus clientes que pasan por el número de Cuadrix: lo que se escribió, su traducción, la hora y si se entregó. Si su cliente manda una nota de voz, foto o archivo, guardamos una copia privada que solo ven usted y su equipo, y lo que se dijo en la nota de voz.",
          "Las llamadas con traductor por el número de Cuadrix: quién llamó a quién, cuándo y cuánto duró. No grabamos la llamada ni guardamos lo que se dijo.",
          "Si su cliente acepta recibir textos de Cuadrix: su número, la fecha y hora en que aceptó y la página donde lo hizo, como prueba. Si escribe STOP, la fecha en que pidió no recibir más.",
          "Los mensajes que nos escribe en Ayuda y nuestras respuestas.",
          "Si usa el botón de Ayuda: lo que escribe o dice, la foto de la pantalla en ese momento si la deja puesta, la página de la app, los errores que vio el navegador y el tipo de teléfono o computadora. La foto solo la ve el equipo de Cuadrix, para ayudarle. Nos llega una copia de lo que escribió o dijo por correo, sin la foto.",
          "Lo que le pregunta a Lupe, el ayudante automático, y lo que Lupe le contesta, para poder seguir la conversación y revisar que conteste bien.",
          "Si llama al número de Cuadrix y nos deja un mensaje: su número y lo que dijo, por escrito. La grabación se borra en cuanto queda escrita. Si no se puede escribir, la guardamos hasta contestarle.",
          "Si pide que le llamemos: el número y la hora que nos dé, solo para esa llamada.",
          "Cuándo abrió la app por última vez y, si la app falla, el error, la página y el tipo de teléfono o computadora, para arreglarlo.",
          "Cuando recomienda a un amigo: el nombre, teléfono, correo, negocio y oficio que escriba. Solo lo usamos para contactarlo sobre Cuadrix y para darle crédito a usted si se une.",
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
      {
        name: "Cloudflare",
        does: "Guarda una copia de respaldo cada noche, por si algo se daña o se borra por error",
        gets: "Una copia de todo lo anterior, cifrada antes de salir de nuestro sistema: Cloudflare no puede leerla. Cada copia se borra sola a los 25 días.",
      },
      { name: "Vercel", does: "Aloja la app", gets: "Las páginas que usted abre" },
      {
        name: "Twilio",
        does: "Envía su código para entrar por texto o WhatsApp, si usted lo elige, y envía y recibe los mensajes de WhatsApp y de texto con sus clientes desde el número de Cuadrix. También conecta las llamadas con traductor: convierte la voz en texto y dice la traducción, con sus proveedores de voz (Deepgram y ElevenLabs), y graba el mensaje que usted nos deja si llama al número de Cuadrix",
        gets: "Su número de celular y el código. El número de su cliente y cada mensaje que usted le manda o que su cliente le contesta. En una llamada con traductor, la voz de los dos mientras dura la llamada y el texto de la traducción.",
      },
      {
        name: "Anthropic (Claude)",
        does: "IA que prepara borradores de presupuestos y traduce los mensajes y las conversaciones con sus clientes, y contesta sus preguntas de Ayuda (Lupe)",
        gets: "Lo que usted escribe o dice para ese presupuesto o para llenar los datos de un cliente (como su nombre, teléfono y dirección), cada mensaje que hay que traducir y, si usa el traductor en la visita o en una llamada, el texto de lo que dicen usted y su cliente. Si pide ayuda, lo que escribe o dice, para que Lupe le conteste y para resumirlo en inglés para nuestro equipo; y si algo no funciona, también la página, el tipo de teléfono o computadora y los errores del navegador, para encontrar la causa, sin su nombre ni la foto. No se usa para entrenar su IA.",
      },
      {
        name: "Resend",
        does: "Envía correos: recordatorios a sus clientes, si usted los activa, la confirmación cuando usted agenda, cambia o cancela su trabajo, nuestras respuestas a usted y nuestra copia de lo que usted pide en Ayuda",
        gets: "El correo de su cliente y el texto del recordatorio o de la confirmación (su nombre, el día, la hora y la dirección del trabajo). Si pide ayuda: su nombre y negocio, el número para llamarle si lo pide, lo que escribió o dijo, la página de la app y el tipo de teléfono o computadora. Nunca la foto de la pantalla.",
      },
      {
        name: "Deepgram",
        does: "Convierte la voz en texto y lee en voz alta los mensajes traducidos y lo que Cuadrix le contesta",
        gets: "Su grabación de voz para esa sola solicitud; si usa el traductor en la visita, la voz de usted y de su cliente, en partes cortas, y el texto de la traducción para decirla en voz alta; las notas de voz que le mandan sus clientes; el mensaje que nos deja por teléfono; el texto de un estimado, factura o acuerdo cuando su cliente toca Escuchar; y el texto que usted pide escuchar o que se manda como nota de voz. No se guarda para entrenamiento.",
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
      {
        name: "Meta (WhatsApp)",
        does: "Entrega los mensajes de WhatsApp",
        gets: "Su número o el de su cliente, el nombre de su negocio y cada mensaje, como en cualquier chat de WhatsApp.",
      },
    ],
    servicesAfter:
      "Cuando manda un presupuesto, factura o mensaje con «WhatsApp, traducido», sale desde el número de WhatsApp de Cuadrix con el nombre de su negocio, y las respuestas de su cliente llegan a la app. Si manda por su propio WhatsApp, texto o correo, sale desde su teléfono, por esas apps.",
    moreSections: [
      {
        heading: "Sus clientes",
        paragraphs: [
          "Usted decide qué clientes agregar y a quién escribir. Escríbale por el WhatsApp o texto de Cuadrix solo a clientes que le dieron su número para hablar del trabajo. Su cliente solo puede ver sus propios presupuestos y documentos, con un enlace privado, y puede descargar su copia firmada. No contactamos a sus clientes por nuestra cuenta.",
        ],
      },
      {
        heading: "Mensajes de texto (SMS)",
        paragraphs: [
          "Ames Capital Group LLC (Cuadrix) envía mensajes de texto a los clientes de los negocios que usan Cuadrix, solo sobre su trabajo: presupuestos, facturas, recordatorios de pago, citas y respuestas del negocio. Cada texto dice el nombre del negocio, por ejemplo «Pintura López vía Cuadrix». Solo le escribimos por texto a quien lo pidió, marcando «Envíenme textos sobre este trabajo» en la página de su presupuesto o factura, o a quien nos escribe primero por texto.",
          "La cantidad de mensajes varía según el trabajo. Pueden aplicar tarifas de mensajes y datos. Responda STOP para no recibir más textos, o HELP para recibir ayuda. También puede escribirnos.",
          "No compartimos ni vendemos números de celular ni el permiso para recibir textos a terceros ni a afiliados para su mercadeo o publicidad. Los datos de aceptación de textos y el permiso no se comparten con nadie, salvo con los servicios que entregan los mensajes (Twilio y las compañías de teléfono).",
        ],
      },
      {
        heading: "Sus opciones",
        paragraphs: [
          "Puede ver, cambiar o borrar sus clientes y presupuestos en la app cuando quiera. Puede borrar su cuenta en Ajustes → Borrar mi cuenta, o escribirnos. Para recibir una copia de todos sus datos, escríbanos. Los borramos en un plazo de 30 días. Un cliente que quiera que se borre su información puede pedírselo a usted o a nosotros.",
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
          "The photos and measurements you add to an estimate. They are kept private; your customer only sees the ones you leave marked for them, through a link that expires after an hour.",
          "When your customer answers an estimate: the name they type, whether they accepted or declined and, if they accept, their electronic signature.",
          "The change orders and agreements you send to be signed. When your customer (or you) signs: the name, initials, drawn signature if any, date and time, IP address and the kind of phone or browser, as proof of the signature.",
          "Your invoices: line items, totals, and whether, when and how they were paid. We never keep card or bank account numbers.",
          "Your Cuadrix plan and plan payments. Stripe keeps your card, not us.",
          "When you sign your agreement with Cuadrix in the app: the text you signed, your name, your initials, your drawn signature if you draw one, the date and time, your sign-in email or phone, your IP address and the kind of phone or browser. We keep it as proof of the signature, for you and for us.",
          "WhatsApp and text (SMS) messages between you and your customers that go through the Cuadrix number: what was written, its translation, the time and whether it was delivered. If your customer sends a voice note, photo or file, we keep a private copy that only you and your team can see, and what was said in the voice note.",
          "Translated phone calls through the Cuadrix number: who called whom, when and for how long. We don't record the call or keep what was said.",
          "If your customer agrees to get texts from Cuadrix: their number, the date and time they agreed and the page where they did it, as proof. If they text STOP, the date they asked us to stop.",
          "The messages you send us in Help, and our answers.",
          "If you use the Help button: what you type or say, the picture of the screen at that moment if you leave it on, the app page, any errors the browser saw and the kind of phone or computer. Only the Cuadrix team sees the picture, to help you. We also get a copy of what you typed or said by email, without the picture.",
          "What you ask Lupe, the automatic helper, and what Lupe answers, so it can follow the conversation and we can check the answers are right.",
          "If you call the Cuadrix number and leave us a message: your number and what you said, in writing. The recording is deleted as soon as it is written down. If it can't be written down, we keep it until we answer you.",
          "If you ask us to call you back: the number and time you give us, only for that call.",
          "When you last opened the app and, if the app crashes, the error, the page and the kind of phone or computer, so we can fix it.",
          "When you refer a friend: the name, phone, email, business and trade you type in. We use it only to contact them about Cuadrix, and to give you credit if they join.",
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
      {
        name: "Cloudflare",
        does: "Keeps a backup copy every night, in case something breaks or is deleted by mistake",
        gets: "A copy of everything above, encrypted before it leaves our system: Cloudflare can't read it. Each copy erases itself after 25 days.",
      },
      { name: "Vercel", does: "Hosts the app", gets: "Pages you open" },
      {
        name: "Twilio",
        does: "Sends your sign-in code by text or WhatsApp, if you choose that, and sends and receives WhatsApp and text messages with your customers from the Cuadrix number. It also connects translated calls: it turns speech into text and says the translation, with its voice providers (Deepgram and ElevenLabs), and records the message you leave us if you call the Cuadrix number",
        gets: "Your cell number and the code. Your customer's number and each message you send them or they send back. On a translated call, both voices during the call and the text of the translation.",
      },
      {
        name: "Anthropic (Claude)",
        does: "AI that drafts estimates and translates messages and conversations with your customers, and answers your Help questions (Lupe)",
        gets: "What you type or say for that estimate or to fill in a customer's details (like their name, phone and address), each message that needs translating and, if you use the translator at a visit or on a call, the text of what you and your customer say. If you ask for help, what you type or say, so Lupe can answer you and to sum it up in English for our team; and if something isn't working, also the page, the kind of phone or computer and the errors the browser saw, to find the cause, without your name or the picture. It is not used to train their AI.",
      },
      {
        name: "Resend",
        does: "Sends emails: reminders to your customers, if you turn them on, the confirmation when you schedule, move or cancel their job, our answers to you, and our copy of what you ask in Help",
        gets: "Your customer's email and the text of the reminder or confirmation (their name, the day, time and address of the job). If you ask for help: your name and business, the number to call you back if you ask for that, what you typed or said, the app page and the kind of phone or computer. Never the picture of the screen.",
      },
      {
        name: "Deepgram",
        does: "Turns voice into text and reads translated messages and Cuadrix's spoken answers out loud",
        gets: "Your voice recording for that one request; if you use the translator at a visit, your voice and your customer's, in short pieces, and the text of the translation to say it out loud; the voice notes your customers send you; the message you leave us by phone; the text of an estimate, invoice or agreement when your customer taps Listen; and the text you ask to hear or send as a voice note. It is not kept for training.",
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
      {
        name: "Meta (WhatsApp)",
        does: "Delivers WhatsApp messages",
        gets: "Your number or your customer's, your business name and each message, like any WhatsApp chat.",
      },
    ],
    servicesAfter:
      "When you send an estimate, invoice or message with \"WhatsApp, translated\", it goes from Cuadrix's WhatsApp number with your business name, and your customer's replies come back to the app. When you send from your own WhatsApp, text or email, it goes from your own phone, through those apps.",
    moreSections: [
      {
        heading: "Your customers",
        paragraphs: [
          "You decide which customers to add and who to message. Only message customers through Cuadrix WhatsApp or text if they gave you their number to talk about the job. Your customer can see only their own estimates and documents, through a private link, and can download their signed copy. We don't contact your customers for our own reasons.",
        ],
      },
      {
        heading: "Text messages (SMS)",
        paragraphs: [
          "Ames Capital Group LLC (Cuadrix) sends text messages to the customers of businesses that use Cuadrix, only about their job: estimates, invoices, payment reminders, appointments and replies from the business. Each text names the business, for example \"Lopez Painting via Cuadrix\". We only text people who asked for it by checking \"Text me about this job\" on their estimate or invoice page, or who text us first.",
          "Message frequency varies by job. Message and data rates may apply. Reply STOP to stop getting texts, or HELP for help. You can also write to us.",
          "No mobile information will be shared with third parties or affiliates for marketing or promotional purposes. Text messaging opt-in data and consent will not be shared with any third parties, except the services that deliver the messages (Twilio and phone carriers).",
        ],
      },
      {
        heading: "Your choices",
        paragraphs: [
          "You can see, change or delete your customers and estimates in the app at any time. You can delete your account in Settings → Delete my account, or write to us. To get a copy of all your data, write to us. We delete it within 30 days. A customer who wants their information removed can ask you or us.",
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
