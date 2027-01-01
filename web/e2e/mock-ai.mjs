// A stand-in for the Claude API, for click-through tests only.
// It answers with fixed, believable output so the app's voice-estimate and
// translate plumbing can be tested without a real key or cost.
import http from "node:http";

const port = Number(process.env.MOCK_AI_PORT || 4010);

function reply(body) {
  const system = JSON.stringify(body.system ?? "");
  if (system.includes("You are a live interpreter at a home-improvement site visit")) {
    const content = String(body.messages[0].content);
    const speech = (content.match(/<speech>\n([\s\S]*)\n<\/speech>/) ?? [, ""])[1];
    const english = /\b(I|the|want|and)\b/.test(speech);
    return { language: english ? "en" : "es", translation: `${english ? "[ES]" : "[EN]"} ${speech}` };
  }
  if (system.includes("You are a live interpreter on a phone call")) {
    const content = String(body.messages[0].content);
    const speech = (content.match(/<speech>\n([\s\S]*)\n<\/speech>/) ?? [, ""])[1];
    if (speech.includes("TV-TEST")) return "[skip]";
    return `${content.includes("Translate it to Spanish") ? "[ES]" : "[EN]"} ${speech}`;
  }
  if (system.includes("You read the transcript of a site visit")) {
    return {
      asked: ["Sala en gris claro TEST", "Molduras en blanco TEST"],
      questions: ["¿Cuántos pies mide la sala?"],
      job: "pintar la sala gris claro y las molduras blancas TEST",
    };
  }
  if (system.includes("You fill in a customer's contact card")) {
    // The second time the card has the name already: only the phone gets fixed.
    const again = String(body.messages[0].content).includes("Marta Voz TEST");
    return { name: again ? "" : "Marta Voz TEST", phone: again ? "9145550177" : "9145550166", address: again ? "" : "12 Main", email: "", language: again ? "" : "es", source: again ? "" : "facebook", notes: "" };
  }
  if (system.includes("You change an estimate the way its owner asks")) {
    // Answering what the app just asked for: only that line's price.
    const asked = String(body.messages[0].content).match(/The app just asked for: the price of line (\d+)/);
    if (asked) return { lines: [{ action: "update", line: Number(asked[1]), own_item: null, kind: null, es: null, en: null, quantity: null, unit_price_dollars: 450 }], title: null, discount: null, tax_percent: null, unclear: "" };
    const none = { own_item: null, kind: null, es: null, en: null, quantity: null, unit_price_dollars: null };
    return {
      lines: [
        { ...none, action: "update", line: 1, unit_price_dollars: 900 },
        { ...none, action: "add", line: null, kind: "labor", es: "Pintar la puerta TEST", en: "Paint the gate TEST", quantity: 2, unit_price_dollars: 50 },
      ],
      title: null, discount: { kind: "percent", value: 10 }, tax_percent: 0, unclear: "",
    };
  }
  if (system.includes("You read photos of purchase receipts")) {
    return { is_receipt: true, vendor: "Home Depot TEST", total_dollars: 187.43, date: "", category: "materials" };
  }
  if (system.includes("You are Lupe, the automatic helper")) {
    const question = (String(body.messages.at(-1).content).match(/<question>\n([\s\S]*)\n<\/question>/) ?? [, ""])[1];
    const answer = { outcome: "answer", reason: "none", language: "es" };
    if (question.includes("subir mis precios")) return { ...answer, answer: "1. Toca Ajustes y luego Precios TEST.\n2. Cambia el precio y guarda", screen: "prices" };
    if (question.includes("cobrar con tarjeta")) return { ...answer, answer: "1. Toca Ajustes TEST.\n2. Toca Pagos.\n3. Toca Conectar.", screen: "none" };
    // Only makes sense when the first question came along too.
    if (question.includes("Y eso cambia")) return { ...answer, answer: body.messages.length > 1 ? "Solo los presupuestos nuevos TEST." : "SIN MEMORIA", screen: "none" };
    // A problem with too little to go on: Lupe asks once, then a person gets it.
    if (question.includes("no sirve el botón")) return { ...answer, outcome: "ask", reason: "bug", answer: "¿Qué botón tocaste TEST?", screen: "none" };
    // A made-up price: the app must not show it.
    if (question.includes("descuento")) return { ...answer, answer: "Te damos 35% de descuento TEST.", screen: "none" };
    return { outcome: "person", reason: "bug", answer: "", language: "es", screen: "none" };
  }
  if (system.includes("You translate a help question and its answer")) {
    const { question, answer } = JSON.parse(body.messages[0].content);
    return { question: `[EN] ${question}`, answer: `[EN] ${answer}` };
  }
  if (system.includes("You rewrite help requests from users of Cuadrix")) {
    const said = (String(body.messages[0].content).match(/<request>\n([\s\S]*)\n<\/request>/) ?? [, ""])[1];
    return { summary: `[EN SUMMARY] ${said.replace(/\s+/g, " ")}`, kind: "problem", language: /[¿áéíóúñ]|quiero|no sirve/i.test(said) ? "es" : "en" };
  }
  if (system.includes("You summarize WhatsApp conversations")) {
    return { summary: "• Resumen TEST: el cliente quiere empezar el lunes." };
  }
  if (system.includes("You translate WhatsApp messages")) {
    const content = String(body.messages[0].content);
    const toSpanish = content.includes("Target language: Spanish");
    const msg = (content.match(/<message>\n([\s\S]*)\n<\/message>/) ?? [, ""])[1];
    if (toSpanish && /[¿¡]/.test(msg)) return { language: "es", translation: msg }; // already Spanish
    return { language: toSpanish ? "en" : "es", translation: `${toSpanish ? "[ES]" : "[EN]"} ${msg}` };
  }
  if (system.includes("You translate a trade business's change order")) {
    const input = JSON.parse(body.messages[0].content);
    const tag = input.target_language === "Spanish" ? "[ES]" : "[EN]";
    return { title: `${tag} ${input.title}`, body: `${tag} ${input.body}` };
  }
  if (system.includes("You translate estimate text")) {
    const input = JSON.parse(body.messages[0].content);
    return { lines: input.lines.map((l) => (l ? `[EN] ${l}` : "")), message: input.message ? `[EN] ${input.message}` : "" };
  }
  if (system.includes("You keep a trade business's estimate in both Spanish and English")) {
    const input = JSON.parse(body.messages[0].content);
    const side = (tag) => ({
      title: input.title ? `${tag}${input.title}` : "",
      message: input.message ? `${tag}${input.message}` : "",
      lines: input.lines.map((l) => (l.text || l.customer ? `${tag}${l.customer || l.text}` : "")),
    });
    return { es: side("[ES] "), en: side("[EN] ") };
  }
  if (Array.isArray(body.messages) && body.max_tokens === 200) return null; // AI check
  // Too few details: the kind of placeholder the real AI once wrote. The app must not keep it.
  if (JSON.stringify(body.messages ?? "").includes("VAGO TEST")) {
    return {
      title: "New estimate", calculators: [], extra_lines: [], custom_items: [], assumptions: [], question: "¿Qué trabajo es?",
      message: "Thank you for considering us for your project. We'll send you a detailed estimate as soon as we confirm the job details.",
    };
  }
  // A big job with sizes missing: a fence with a gate but no length, the house exterior and the deck.
  // Once the answer is in, the fence has its length.
  if (JSON.stringify(body.messages ?? "").includes("SIN MEDIDAS TEST")) {
    const answered = JSON.stringify(body.messages).includes("Already asked");
    const calc = (pack, es, en, values, missing = "") => ({ pack, es, en, missing, labor_only: false, extras_only: false, values: Object.entries(values).map(([field, value]) => ({ field, value })) });
    return {
      title: "Trabajo grande TEST", custom_items: [], assumptions: [], question: "", message: "",
      calculators: [
        calc("painting", "Pintar el garaje", "Paint the garage", { wall_sqft: "500" }),
        calc("painting", "Pintar la casa por fuera", "Paint the house exterior", {}, "el tamaño de la casa por fuera"),
        calc("fencing", "Poner cerca de aluminio", "Install aluminum fence", { material: "aluminum", gates: "1", ...(answered ? { linear_feet: "100" } : {}) }, answered ? "" : "el largo de la cerca"),
      ],
      extra_lines: [{ kind: "labor", es: "Pintar escaleras y deck", en: "Paint stairs and deck", quantity: 1, per: "sq_ft", missing: "el tamaño de las escaleras y el deck", unit_price_dollars: null }],
    };
  }
  // A size with no price, for the "one price for the whole line" check.
  if (JSON.stringify(body.messages ?? "").includes("MOLDURAS TEST")) {
    return {
      title: "Molduras TEST", calculators: [], custom_items: [], assumptions: [], question: "¿Cuántos cuartos?", message: "",
      extra_lines: [
        { kind: "labor", es: "Pintar molduras", en: "Paint trim", quantity: 80, per: "linear_ft", missing: "", unit_price_dollars: null },
        { kind: "labor", es: "Pintar techo", en: "Paint ceiling", quantity: 200, per: "sq_ft", missing: "", unit_price_dollars: 2 },
      ],
    };
  }
  return {
    title: "Interior painting, 2 bedrooms",
    calculators: [{ pack: "painting", values: [{ field: "length", value: "12" }, { field: "width", value: "14" }, { field: "rooms", value: "2" }], labor_only: false, es: "Pintar cuartos", en: "Paint bedrooms", missing: "", extras_only: false }],
    extra_lines: [{ kind: "labor", es: "Mover muebles", en: "Move furniture", quantity: 1, per: "job", missing: "", unit_price_dollars: 150 }],
    // The owner's own items, when the app listed any: use the first one.
    custom_items: [...JSON.stringify(body.messages ?? "").matchAll(/id \\"(\w+)\\"/g)].slice(0, 1).map((m) => ({ id: m[1], quantity: 2 })),
    assumptions: ["Dos manos de pintura."], question: "",
    message: "Thank you for the opportunity. Here is your estimate.",
  };
}

// Stand-in for Geoapify address autocomplete (GET /v1/geocode/autocomplete?text=...).
function addresses(text) {
  const all = [
    { housenumber: "12", street: "Main Street", city: "White Plains", state_code: "NY", postcode: "10601", country_code: "us" },
    { housenumber: "12", street: "Main Street", city: "New Rochelle", state_code: "NY", postcode: "10801", country_code: "us" },
  ];
  return /main/i.test(text) ? all : [];
}

let heard = 0;
let missNext = "";
http.createServer((req, res) => {
  if (req.method === "GET" && req.url?.startsWith("/v1/geocode/autocomplete")) {
    const text = new URL(req.url, "http://x").searchParams.get("text") ?? "";
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ results: addresses(text) }));
    return;
  }
  // Stand-in for Deepgram speech-to-text: the customer and the owner take turns.
  // Stand-in for Deepgram text-to-speech (a message read out loud): a few bytes of "mp3"
  // that say which voice read which words.
  if (req.method === "POST" && req.url?.startsWith("/v1/speak")) {
    const parts = [];
    req.on("data", (c) => parts.push(c));
    req.on("end", () => {
      const voice = new URL(req.url, "http://x").searchParams.get("model");
      res.writeHead(200, { "content-type": "audio/mpeg" });
      res.end(Buffer.from(`ID3 mock speech ${voice}: ${JSON.parse(Buffer.concat(parts).toString()).text}`));
    });
    return;
  }
  // A customer's WhatsApp voice note (audio/ogg): fixed words, or none for the "silence" file.
  if (req.method === "POST" && req.url?.startsWith("/v1/listen") && req.headers["content-type"] === "audio/ogg") {
    const parts = [];
    req.on("data", (c) => parts.push(c));
    req.on("end", () => {
      const silent = Buffer.concat(parts).toString().includes("silence");
      const transcript = silent ? "" : "Hi, can you come Tuesday to look at the kitchen?";
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ metadata: { duration: 4 }, results: { channels: [{ alternatives: [{ transcript }] }] } }));
    });
    return;
  }
  // A phone message for Cuadrix (audio/mpeg).
  if (req.method === "POST" && req.url?.startsWith("/v1/listen") && req.headers["content-type"] === "audio/mpeg") {
    const parts = [];
    req.on("data", (c) => parts.push(c));
    req.on("end", () => {
      const id = Buffer.concat(parts).toString();
      if (id.startsWith("REbroken")) { res.writeHead(400); return res.end("{}"); }
      const transcript = id.startsWith("REprices") ? "¿Cómo puedo subir mis precios?" : id.startsWith("REcard") ? "¿Cómo hago para cobrar con tarjeta?" : id.startsWith("REbug") ? "Aquí no sirve el botón de guardar TEST"
        : id.startsWith("REenglish") ? "I want a refund TEST" : id.startsWith("RErefund") ? "Quiero un reembolso TEST" : id.startsWith("REstranger") ? "I can't get in TEST" : "";
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ metadata: { duration: 8 }, results: { channels: [{ alternatives: [{ transcript }] }] } }));
    });
    return;
  }
  // The next recording has words that listening for both languages at once misses.
  // "all": it has no words at all, in any language, until told otherwise.
  if (req.method === "POST" && req.url?.startsWith("/miss/")) { missNext = req.url.slice(6); return res.end("ok"); }
  if (req.method === "POST" && req.url?.startsWith("/v1/listen")) {
    req.resume();
    req.on("end", () => {
      if (missNext === "all" || (missNext === "once" && req.url.includes("language=multi"))) {
        if (missNext === "once") missNext = "";
        res.writeHead(200, { "content-type": "application/json" });
        return res.end(JSON.stringify({ metadata: { duration: 1 }, results: { channels: [{ alternatives: [{ transcript: "" }] }] } }));
      }
      heard += 1;
      const transcript = heard % 2 ? "I want the living room painted light gray and the trim white" : "Sí, también le arreglo la pared";
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ metadata: { duration: 3 }, results: { channels: [{ alternatives: [{ transcript }] }] } }));
    });
    return;
  }
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    const body = raw ? JSON.parse(raw) : {};
    const out = reply(body);
    const text = out === null ? "ok" : typeof out === "string" ? out : JSON.stringify(out);
    const usage = { input_tokens: 100, output_tokens: 50, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
    if (body.stream) {
      // Word by word, like the real one.
      res.writeHead(200, { "content-type": "text/event-stream" });
      const event = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
      event("message_start", { message: { id: "msg_mock", type: "message", role: "assistant", model: body.model, content: [], stop_reason: null, stop_sequence: null, usage } });
      event("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
      for (const word of text.match(/\S+\s*/g) ?? []) event("content_block_delta", { index: 0, delta: { type: "text_delta", text: word } });
      event("content_block_stop", { index: 0 });
      event("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 50 } });
      event("message_stop", {});
      return res.end();
    }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({
      id: "msg_mock", type: "message", role: "assistant", model: body.model ?? "mock",
      content: [{ type: "text", text }], stop_reason: "end_turn", stop_sequence: null,
      usage,
    }));
  });
}).listen(port, "127.0.0.1", () => console.log(`mock AI on http://127.0.0.1:${port}`));

// A stand-in for Twilio (WhatsApp), on its own port: every template is approved (but not help_steps_3 to 5),
// every message is accepted, and GET /sent lists what the app sent.
const twilioPort = Number(process.env.MOCK_TWILIO_PORT || 4020);
const sent = [];
const deleted = [];
// A 2x2 green PNG, for a customer's photo.
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGPgq4kCIgYIBQAXzgORRdwGpQAAAABJRU5ErkJggg==";
const templateNames = ["estimate", "invoice", "message", "owner_alert", "agreement_signed", "problem_report", "owner_weekly", "founder_alert", "owner_paperwork", "help_reply", "help_steps_2"].flatMap((k) => ["en", "es"].map((l) => `cuadrix_${k}_${l}_v1`));
http.createServer((req, res) => {
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    const json = (status, data) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(data)); };
    if (req.method === "GET" && req.url === "/sent") return json(200, sent);
    // Stand-in for the line that starts Michael's Claude task.
    if (req.method === "POST" && req.url === "/claude-line") {
      sent.push({ line: true, auth: req.headers.authorization, version: req.headers["anthropic-version"], ...JSON.parse(raw) });
      return json(200, { type: "routine_fire" });
    }
    if (req.method === "GET" && req.url === "/deleted") return json(200, deleted);
    // A phone message: the mp3 holds the words the "caller" said, taken from its id.
    const recording = req.url.match(/\/Recordings\/(RE\w+)\.(mp3|json)$/);
    if (recording && !req.headers.authorization?.startsWith("Basic ")) return json(401, { message: "no password" });
    if (recording && req.method === "DELETE") {
      deleted.push(req.url);
      res.writeHead(204);
      return res.end();
    }
    if (recording && req.method === "GET") {
      res.writeHead(200, { "content-type": "audio/mpeg" });
      return res.end(recording[1]);
    }
    // A customer's voice note, photo or file: Twilio's link redirects to its file store,
    // which must be fetched WITHOUT the Twilio password.
    const media = req.url.match(/\/Messages\/[^/]+\/Media\/([a-z]+)[^/]*$/);
    if (req.method === "GET" && media) {
      if (!req.headers.authorization?.startsWith("Basic ")) return json(401, { message: "no password" });
      res.writeHead(307, { location: `/files/${media[1]}` });
      return res.end();
    }
    if (req.method === "DELETE" && /\/Media\/[^/]+\.json$/.test(req.url)) {
      deleted.push(req.url);
      res.writeHead(204);
      return res.end();
    }
    if (req.method === "GET" && req.url.startsWith("/files/")) {
      if (req.headers.authorization) return json(400, { message: "the password went to the file store" });
      const name = req.url.slice("/files/".length);
      if (name.startsWith("photo")) {
        res.writeHead(200, { "content-type": "image/png" });
        return res.end(Buffer.from(PNG, "base64"));
      }
      res.writeHead(200, { "content-type": "audio/ogg" });
      return res.end(Buffer.from(`OggS mock ${name}`));
    }
    if (req.method === "GET" && req.url.startsWith("/v1/ContentAndApprovals")) {
      return json(200, {
        contents: templateNames.map((n, i) => ({ sid: `HX${String(i).padStart(32, "0")}`, friendly_name: n, approval_requests: { status: "approved", name: n } })),
        meta: { next_page_url: null },
      });
    }
    // Phone alerts (Apple's push service): the message is locked, so only that it came can be checked.
    if (req.method === "POST" && req.url.startsWith("/webpush/")) {
      sent.push({ webpush: req.url, encoding: req.headers["content-encoding"], auth: req.headers.authorization, urgency: req.headers.urgency });
      if (req.url.endsWith("/gone")) return json(410, {});
      return json(201, {});
    }
    // Resend (customer emails) shares this stand-in: POST /emails.
    if (req.method === "POST" && req.url === "/emails") {
      const id = `em_${Date.now().toString(16)}${sent.length}`;
      sent.push({ id, email: true, ...JSON.parse(raw || "{}") });
      return json(200, { id });
    }
    if (req.method === "POST" && /\/Messages\.json$/.test(req.url)) {
      const form = Object.fromEntries(new URLSearchParams(raw));
      const sid = `SM${Date.now().toString(16)}${sent.length}`;
      sent.push({ sid, ...form });
      return json(201, { sid, status: "queued" });
    }
    // Phone calls: POST /Calls.json starts one, POST /Calls/CA….json changes one. GET /sent lists both.
    const callPath = req.method === "POST" && req.url.match(/\/Calls(?:\/(CA\w+))?\.json$/);
    if (callPath) {
      const form = Object.fromEntries(new URLSearchParams(raw));
      const sid = callPath[1] ?? `CA${Date.now().toString(16)}${sent.length}`;
      sent.push({ sid, call: callPath[1] ? "change" : "start", ...form });
      return json(callPath[1] ? 200 : 201, { sid, status: "queued" });
    }
    json(404, { message: "not mocked" });
  });
}).listen(twilioPort, "127.0.0.1", () => console.log(`mock Twilio on http://127.0.0.1:${twilioPort}`));
