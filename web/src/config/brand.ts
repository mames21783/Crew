// ============================================================
//  BRAND SETTINGS: change the app name, tagline and colors here
//  and only here. Example: name: "Faenio"
// ============================================================
export const brand = {
  name: "Cuadrix",
  tagline: {
    es: "Tu negocio, en tu idioma",
    en: "Your business, in your language",
  },
  // Main color (buttons, header). Also set in globals.css as --color-brand.
  primaryColor: "#0E7C5A",
  // The company that runs the app, shown in the footer and legal pages.
  company: "Ames Capital Group LLC",
  // Where owners write for privacy questions, data copies and deletion.
  // Shown on the privacy page. Leave empty until the address is ready.
  contactEmail: "mames@cuadrix.app",
  // Cuadrix's phone for owners' questions, shown in the pilot agreement.
  // Leave empty to show only the email. Michael's cell for the pilot (Dec 20 2026);
  // swap for a Cuadrix business line later.
  contactPhone: "(914) 469-1769",
  // Call and WhatsApp buttons with that number in Help. Off (Michael, Dec 22 2026): owners
  // ask for a call back instead. Turn it on when there is a person for support, and put
  // the support line above.
  supportPhoneLine: false as boolean,
  // The Cuadrix number, where Lupe takes a message from an owner who would rather call
  // (Dec 22 2026). Shown at the bottom of Help while messagePhoneOn is true; the number answers either way.
  messagePhone: "(914) 647-6987",
  // Shows that number in Help and lets Lupe give it out. Off since Dec 23 2026: calls to it
  // stop at the phone company. Turn it on once a real call gets through; nothing else to change.
  messagePhoneOn: false as boolean,
  // Michael's Google Calendar booking page, opened from cuadrix.app/cita.
  // While empty, that page offers WhatsApp instead, so the link always works.
  bookingUrl: "",
} as const;
