// "Cámbiate a Cuadrix": how to bring customers and prices over from another app.
// Used by the public switch page (/cambiate) and the import screen (/import).
// Steps come from each app's own help pages (checked Dec 20 2026). Apps change
// their menus, so keep the steps short and re-check them now and then.
// Naming other apps is only to say where an owner's own data comes from:
// never claim anything about their prices or features here.

type Words = { es: string; en: string };
export type ExportGuide = {
  /** Used in links like /cambiate?de=jobber */
  id: string;
  name: string;
  /** The name in Spanish, when it isn't an app's name. */
  nameEs?: string;
  customers: Words[];
  prices?: Words[];
};

const w = (es: string, en: string): Words => ({ es, en });

/**
 * "2 months free when you switch" (Michael, Dec 20 2026). Earned by importing
 * customers from one of these apps; applied as a free trial on the owner's
 * first paid plan. A referral's free month doesn't add to it: the longer one wins.
 */
export const SWITCH_OFFER = { months: 2, trialDays: 60 };
export const OFFER_APPS = ["Jobber", "Housecall Pro", "ServiceTitan", "Square", "QuickBooks", "Joist", "Workiz", "Markate", "Yardbook", "Thryv"];

export const EXPORT_GUIDES: ExportGuide[] = [
  {
    id: "jobber",
    name: "Jobber",
    customers: [
      w("En Jobber, abre Clients (Clientes).", "In Jobber, open Clients."),
      w("Toca More Actions → Export Clients y elige CSV (o VCard).", "Tap More Actions → Export Clients and pick CSV (or VCard)."),
      w("Jobber te manda el archivo por correo. Bájalo y súbelo aquí.", "Jobber emails you the file. Download it and upload it here."),
    ],
    prices: [
      w("Abre tu lista de productos y servicios (Products & Services o Pricebook).", "Open your products and services list (Products & Services or Pricebook)."),
      w("Toca More Actions → Export CSV.", "Tap More Actions → Export CSV."),
    ],
  },
  {
    id: "housecall",
    name: "Housecall Pro",
    customers: [
      w("En Housecall Pro, abre Customers (Clientes).", "In Housecall Pro, open Customers."),
      w("Toca Actions → Export y luego Send Me The File.", "Tap Actions → Export, then Send Me The File."),
      w("Te llega un CSV por correo. Bájalo y súbelo aquí.", "A CSV arrives by email. Download it and upload it here."),
    ],
    prices: [
      w("Abre Settings (el engrane) → Price Book.", "Open Settings (the gear) → Price Book."),
      w("Elige Services o Materials y toca Export. Te llega por correo.", "Pick Services or Materials and tap Export. It arrives by email."),
    ],
  },
  {
    id: "quickbooks",
    name: "QuickBooks",
    customers: [
      w("En QuickBooks Online, abre Customers (Clientes).", "In QuickBooks Online, open Customers."),
      w("Toca el ícono de exportar (junto a imprimir) → Export to Excel.", "Tap the export icon (next to print) → Export to Excel."),
      w("Sube el archivo de Excel aquí tal como está.", "Upload the Excel file here as it is."),
    ],
    prices: [
      w("Abre Products and Services y toca el ícono de exportar → Export to Excel.", "Open Products and Services and tap the export icon → Export to Excel."),
    ],
  },
  {
    id: "square",
    name: "Square",
    customers: [
      w("En el Dashboard de Square (en la computadora), abre Customers → Directory.", "In the Square Dashboard (on a computer), open Customers → Directory."),
      w("Toca Import/Export customers → Export customers.", "Tap Import/Export customers → Export customers."),
      w("Sube el archivo aquí.", "Upload the file here."),
    ],
    prices: [
      w("Abre Items → Item library → Actions → Export library.", "Open Items → Item library → Actions → Export library."),
    ],
  },
  {
    id: "contactos",
    name: "Phone contacts",
    nameEs: "Contactos del teléfono",
    customers: [
      w("Google: entra a contacts.google.com, toca Exportar y elige CSV de Google o vCard.", "Google: go to contacts.google.com, tap Export and pick Google CSV or vCard."),
      w("iPhone: entra a icloud.com/contacts, elige tus clientes y toca Exportar vCard.", "iPhone: go to icloud.com/contacts, pick your customers and tap Export vCard."),
      w("Android: en Contactos, toca Arreglar y administrar → Exportar a archivo (.vcf).", "Android: in Contacts, tap Fix & manage → Export to file (.vcf)."),
    ],
  },
  {
    id: "excel",
    name: "Excel / Google Sheets",
    customers: [
      w("Pon una fila de títulos arriba: Nombre, Teléfono, Correo, Dirección, Notas.", "Put a row of headings on top: Name, Phone, Email, Address, Notes."),
      w("Excel: sube el archivo .xlsx. Google Sheets: Archivo → Descargar → CSV.", "Excel: upload the .xlsx file. Google Sheets: File → Download → CSV."),
    ],
    prices: [
      w("Columnas: Nombre, Precio y, si quieres, Unidad (galón, pie², hora).", "Columns: Name, Price and, if you like, Unit (gallon, sq ft, hour)."),
    ],
  },
];

/** "Otra app": works for ServiceTitan, Joist, Workiz, Yardbook and others. */
export const OTHER_APP: Words = w(
  "¿Usas otra app (ServiceTitan, Joist, Workiz, Yardbook…)? Busca \"Export\" o \"Exportar\" en su lista de clientes y sube el archivo CSV o Excel. Cuadrix lee las columnas solo.",
  "Use another app (ServiceTitan, Joist, Workiz, Yardbook…)? Look for \"Export\" on its customer list and upload the CSV or Excel file. Cuadrix reads the columns for you.",
);

export function guideFor(id: string | undefined): ExportGuide | undefined {
  return EXPORT_GUIDES.find((g) => g.id === id);
}

/** Text of the public switch page. {app} is the app's name, or "otra app". */
export const SWITCH_PAGE = {
  es: {
    title: "Cámbiate a Cuadrix",
    heroFrom: "¿Usas {app}? Pasa tus clientes y precios a Cuadrix en minutos.",
    hero: "Pasa tus clientes y precios a Cuadrix en minutos.",
    anyApp: "otra app",
    sub: "Desde Jobber, Housecall Pro, QuickBooks, Square, tus contactos del teléfono, Excel o tu libreta. Todo en español para ti, y en inglés para tus clientes.",
    stepsTitle: "Así de fácil",
    steps: [
      "Saca tu lista de clientes de tu app actual (abajo te decimos cómo).",
      "Súbela en Cuadrix: Clientes → Importar. Cuadrix lee las columnas solo y no repite clientes que ya tienes.",
      "Listo. Manda tu primer estimado hoy mismo.",
    ],
    help: "¿Prefieres que lo hagamos contigo? Te ayudamos gratis por teléfono o WhatsApp.",
    whyTitle: "Lo que ya tienes en Cuadrix",
    plansTitle: "Un precio fijo, todo incluido",
    perMonth: "/mes",
    howTitle: "Cómo sacar tus datos",
    customersLabel: "Clientes",
    pricesLabel: "Precios",
    keepOld: "No tienes que cancelar nada el primer día: usa las dos apps hasta que te sientas listo.",
    yourData: "Tus datos son tuyos. Nunca los vendemos ni los usamos para anuncios.",
    ctaDemo: "Ver la demo",
    ctaImport: "Ya tengo cuenta: importar",
    ctaWhatsapp: "Escríbenos por WhatsApp",
    offer: "🎁 2 meses gratis si te cambias de otra app",
    offerFine: "Para dueños que traen sus clientes de otra app (Jobber, Housecall Pro, QuickBooks, Square y otras) con el importador de Cuadrix. Tus primeros 2 meses del plan que elijas son gratis.",
    trademarks: "Jobber, Housecall Pro, QuickBooks, Square, ServiceTitan y los otros nombres son marcas de sus dueños. Cuadrix no tiene relación con ellos; los nombramos solo para explicar cómo traer tus propios datos.",
    whatsappText: "Hola, quiero cambiarme a Cuadrix.",
  },
  en: {
    title: "Switch to Cuadrix",
    heroFrom: "Using {app}? Bring your customers and prices to Cuadrix in minutes.",
    hero: "Bring your customers and prices to Cuadrix in minutes.",
    anyApp: "another app",
    sub: "From Jobber, Housecall Pro, QuickBooks, Square, your phone contacts, Excel or your notebook. Everything in Spanish for you, and in English for your customers.",
    stepsTitle: "It's this easy",
    steps: [
      "Export your customer list from your current app (we show you how below).",
      "Upload it in Cuadrix: Customers → Import. Cuadrix reads the columns for you and skips customers you already have.",
      "Done. Send your first estimate today.",
    ],
    help: "Rather do it together? We help for free by phone or WhatsApp.",
    whyTitle: "What you already get in Cuadrix",
    plansTitle: "One fixed price, everything included",
    perMonth: "/mo",
    howTitle: "How to export your data",
    customersLabel: "Customers",
    pricesLabel: "Prices",
    keepOld: "You don't have to cancel anything on day one: use both apps until you feel ready.",
    yourData: "Your data is yours. We never sell it or use it for ads.",
    ctaDemo: "See the demo",
    ctaImport: "I have an account: import",
    ctaWhatsapp: "Message us on WhatsApp",
    offer: "🎁 2 months free when you switch from another app",
    offerFine: "For owners who bring their customers over from another app (Jobber, Housecall Pro, QuickBooks, Square and others) with Cuadrix's importer. Your first 2 months on the plan you pick are free.",
    trademarks: "Jobber, Housecall Pro, QuickBooks, Square, ServiceTitan and the other names are trademarks of their owners. Cuadrix is not affiliated with them; we name them only to explain how to bring over your own data.",
    whatsappText: "Hi, I'd like to switch to Cuadrix.",
  },
} as const;
