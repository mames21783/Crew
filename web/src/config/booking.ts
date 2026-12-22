// Words for the public "book a time" page (/cita, English at /book).
// The link goes on social posts, so it must make sense to someone who has never heard of Cuadrix.
export const BOOKING_PAGE = {
  es: {
    title: "Agenda 15 minutos",
    sub: "Te enseñamos Cuadrix con un trabajo tuyo. Gratis y sin compromiso.",
    steps: [
      "Escoge el día y la hora.",
      "Nos vemos por video o por teléfono.",
      "Dinos un trabajo y míralo convertirse en un estimado en inglés.",
    ],
    language: "Michael, el fundador, habla inglés. Tú habla en español: usamos el traductor de Cuadrix en la llamada.",
    pickTime: "Escoger día y hora",
    whatsapp: "Escríbenos por WhatsApp",
    whatsappText: "Hola, vi el video de Cuadrix y quiero agendar 15 minutos. Mi nombre es ___ y me dedico a ___. Me queda bien el ___ a las ___.",
    demo: "Probar la demo ahora",
  },
  en: {
    title: "Book 15 minutes",
    sub: "We'll show you Cuadrix with one of your own jobs. Free, no obligation.",
    steps: [
      "Pick a day and time.",
      "We meet by video or phone.",
      "Tell us about a job and watch it become an estimate in English.",
    ],
    language: "Michael, the founder, speaks English. You can speak Spanish: we use the Cuadrix translator on the call.",
    pickTime: "Pick a day and time",
    whatsapp: "Message us on WhatsApp",
    whatsappText: "Hi, I saw the Cuadrix video and I'd like to book 15 minutes. My name is ___ and my trade is ___. A good time for me is ___ at ___.",
    demo: "Try the demo now",
  },
} as const;
