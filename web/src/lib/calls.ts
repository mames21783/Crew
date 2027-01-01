import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  businessesForCaller, callablePhone, callCostMicros, gatherTag, HANGUP, MAX_CALL_SECONDS, relayTag, relayToken,
  FIRST_PICK, langOfKey, lupeTag, offerOther, offerThenGo, RING_SECONDS, say, sayTag, twiml, xml, type CallLang, type Side,
} from "./call-rules";
import type { CallTiming } from "./call-timing";
import { clean } from "./env";
import { notifyBusiness } from "./push";
import { HELP_KEY, messageWords, unknownMenu } from "./phone-message-rules";
import { askForMessage, ownerOf } from "./phone-messages";
import { spendCeilingReached } from "./safety";
import { whatsappCostMicros } from "./costs";
import { logUsage } from "./usage";
import { sendWhatsApp, twilioAuthToken, twilioCalls, WHATSAPP_NUMBER, whatsappConfigured } from "./whatsapp";
import { templateValue } from "./whatsapp-rules";

// Translated phone calls on one phone. Cuadrix rings the owner's own cell and the
// customer, and each side is connected to the live translator (call-relay.ts).
// Only the server's secret key touches these tables; callers check who is asking first.

/** Calls use the same Twilio account and number as WhatsApp. */
export const callsConfigured = whatsappConfigured;

export type PhoneCall = {
  id: string;
  business_id: string;
  customer_id: string;
  direction: "out" | "in";
  translated: boolean;
  owner_phone: string;
  customer_phone: string;
  owner_lang: CallLang;
  customer_lang: CallLang;
  status: "ringing" | "active" | "ended";
  owner_sid: string;
  customer_sid: string;
  owner_answered_at: string | null;
  customer_answered_at: string | null;
  ended_at: string | null;
  created_at: string;
};
export type CallWithNames = PhoneCall & { business: string; customer: string };

export type StartProblem = "config" | "nophone" | "ownphone" | "busy" | "other";
type CallBusiness = { id: string; name: string; phone: string };
type CallCustomer = { id: string; name: string; phone: string };

const lang = (v: unknown): CallLang => (v === "en" ? "en" : "es");
const one = <T,>(v: T | T[]) => (Array.isArray(v) ? v[0] : v);

export async function loadCall(db: SupabaseClient, id: string): Promise<CallWithNames | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await db.from("phone_calls").select("*, businesses (name), customers (name)").eq("id", id).maybeSingle();
  if (error) console.error("loadCall failed", error.message);
  if (!data) return null;
  const { businesses, customers, ...call } = data;
  return { ...(call as PhoneCall), business: one(businesses)?.name ?? "Cuadrix", customer: one(customers)?.name ?? "" };
}

/** The live call and side behind one of Twilio's own call ids. */
export async function findBySid(db: SupabaseClient, sid: string): Promise<{ callId: string; side: Side } | null> {
  if (!/^CA\w{6,62}$/.test(sid)) return null;
  const { data } = await db.from("phone_calls").select("id, owner_sid").neq("status", "ended")
    .or(`owner_sid.eq.${sid},customer_sid.eq.${sid}`).limit(1).maybeSingle();
  return data ? { callId: data.id, side: data.owner_sid === sid ? "owner" : "customer" } : null;
}

const hook = (origin: string, step: string, callId: string, side?: Side) =>
  `${origin}/api/twilio/voice/${step}?call=${callId}${side ? `&side=${side}` : ""}`;

/** Where Twilio opens the live connection. Only the click-through test sets TWILIO_RELAY_URL. */
function relayUrl(origin: string) {
  return clean(process.env.TWILIO_RELAY_URL, "TWILIO_RELAY_URL") || `${origin.replace(/^http/, "ws")}/api/twilio/voice/relay`;
}

/** Puts one side of the call through to the live translator. */
function relay(call: PhoneCall, side: Side, greeting: string, origin: string, plain = false) {
  return twiml(relayTag({
    wsUrl: relayUrl(origin), doneUrl: hook(origin, "done", call.id, side) + (plain ? "&plain=1" : ""), plain,
    lang: side === "owner" ? call.owner_lang : call.customer_lang,
    greeting, callId: call.id, side, token: relayToken(twilioAuthToken(), call.id, side),
  }));
}

/** Rings one side. Returns Twilio's id for that half of the call, or null. */
async function ring(call: PhoneCall, side: Side, origin: string): Promise<string | null> {
  try {
    const res = await twilioCalls("", {
      To: side === "owner" ? call.owner_phone : call.customer_phone,
      From: WHATSAPP_NUMBER,
      Url: hook(origin, side, call.id), Method: "POST",
      StatusCallback: hook(origin, "done", call.id, side), StatusCallbackMethod: "POST",
      Timeout: String(RING_SECONDS), TimeLimit: String(MAX_CALL_SECONDS),
    });
    if (res.ok && res.data.sid) return String(res.data.sid);
    console.error("call failed to start", side, res.status, res.data.code, res.data.message);
  } catch (error) {
    console.error("call failed to start", side, error);
  }
  return null;
}

/** Changes a call that is going on: say something and hang up, or just hang up. */
async function changeCall(sid: string, form: Record<string, string>) {
  try {
    const res = await twilioCalls(`/${sid}`, form);
    // 21220: the call is already over. That's what we wanted.
    if (!res.ok && Number(res.data.code) !== 21220) console.error("call change failed", res.status, res.data.code, res.data.message);
  } catch (error) {
    console.error("call change failed", error);
  }
}

/** A call that never got its ending from Twilio must not block the next one. */
async function clearStale(db: SupabaseClient, businessId: string) {
  const ago = (s: number) => new Date(Date.now() - s * 1000).toISOString();
  const { data } = await db.from("phone_calls").select("id, status, created_at").eq("business_id", businessId).neq("status", "ended").lt("created_at", ago(3 * 60));
  for (const c of data ?? []) {
    if (c.status === "ringing" || c.created_at < ago(MAX_CALL_SECONDS + 5 * 60)) await endCall(db, c.id, "owner");
  }
}

async function createCall(db: SupabaseClient, row: Omit<Partial<PhoneCall>, "id"> & { started_by?: string }): Promise<PhoneCall | "busy" | null> {
  await clearStale(db, row.business_id!);
  const { data, error } = await db.from("phone_calls").insert(row).select("*").single();
  if (error) {
    if (error.code === "23505") return "busy";
    console.error("createCall failed", error.message);
    return null;
  }
  return data as PhoneCall;
}

/** The owner taps "Call with translator": their own phone rings first. The customer gets the other language. */
export async function startCall(db: SupabaseClient, opts: { business: CallBusiness; customer: CallCustomer; userId: string; origin: string; ownerLang: CallLang }): Promise<{ ok: true } | { ok: false; problem: StartProblem }> {
  const { business, customer } = opts;
  if (!callsConfigured) return { ok: false, problem: "config" };
  const ownerPhone = callablePhone(business.phone);
  const customerPhone = callablePhone(customer.phone);
  if (!ownerPhone || ownerPhone === WHATSAPP_NUMBER) return { ok: false, problem: "ownphone" };
  if (!customerPhone || customerPhone === WHATSAPP_NUMBER || customerPhone === ownerPhone) return { ok: false, problem: "nophone" };
  // Hidden safety ceiling: no limit message is shown.
  if (await spendCeilingReached(business.id)) return { ok: false, problem: "other" };
  const call = await createCall(db, {
    business_id: business.id, customer_id: customer.id, started_by: opts.userId, direction: "out",
    owner_phone: ownerPhone, customer_phone: customerPhone, owner_lang: opts.ownerLang, customer_lang: opts.ownerLang === "es" ? "en" : "es",
  });
  if (call === "busy") return { ok: false, problem: "busy" };
  if (!call) return { ok: false, problem: "other" };
  const sid = await ring(call, "owner", opts.origin);
  if (!sid) {
    await endCall(db, call.id, "owner");
    return { ok: false, problem: "other" };
  }
  await db.from("phone_calls").update({ owner_sid: sid }).eq("id", call.id);
  return { ok: true };
}

/** The owner's phone was picked up. A key press proves it's them and not their voicemail. */
export async function ownerPickedUp(db: SupabaseClient, callId: string, origin: string): Promise<string> {
  const call = await loadCall(db, callId);
  if (!call || call.status === "ended") return twiml(HANGUP);
  const text = (call.direction === "out" ? say.ownerPressOut : say.ownerPressIn)[call.owner_lang](call);
  return twiml(gatherTag(hook(origin, "owner-key", call.id), sayTag(call.owner_lang, text)), HANGUP);
}

/** The owner pressed a key: call the customer, or join the customer who is waiting. */
export async function ownerReady(db: SupabaseClient, callId: string, origin: string): Promise<string> {
  const call = await loadCall(db, callId);
  if (!call || call.status === "ended") return twiml(HANGUP);
  const { data: first } = await db.from("phone_calls").update({ owner_answered_at: new Date().toISOString() })
    .eq("id", call.id).is("owner_answered_at", null).neq("status", "ended").select("id");
  if (!first?.length) return twiml(HANGUP);
  if (call.direction === "in") {
    await db.from("phone_calls").update({ status: "active" }).eq("id", call.id).neq("status", "ended");
    await sendLine(db, call.id, "customer", say.ownerJoined[call.customer_lang](call));
    return relay(call, "owner", say.ownerConnected[call.owner_lang](call), origin);
  }
  const sid = await ring(call, "customer", origin);
  if (!sid) {
    await endCall(db, call.id, "customer", { tellOther: false });
    return twiml(sayTag(call.owner_lang, say.failed[call.owner_lang]()), HANGUP);
  }
  const { data: live } = await db.from("phone_calls").update({ customer_sid: sid }).eq("id", call.id).neq("status", "ended").select("id");
  // The owner hung up while the customer's call was being placed: stop it.
  if (!live?.length) {
    await changeCall(sid, { Status: "completed" });
    return twiml(HANGUP);
  }
  return relay(call, "owner", say.ownerCalling[call.owner_lang](call), origin);
}

/** The customer picked up a call from the owner: the notice first, then the translator. */
export async function customerPickedUp(db: SupabaseClient, callId: string, origin: string): Promise<string> {
  const call = await loadCall(db, callId);
  if (!call || call.status === "ended") return twiml(HANGUP);
  const { data: first } = await db.from("phone_calls").update({ status: "active", customer_answered_at: new Date().toISOString() })
    .eq("id", call.id).is("customer_answered_at", null).neq("status", "ended").select("id");
  if (first?.length) await sendLine(db, call.id, "owner", say.customerAnswered[call.owner_lang](call));
  return relay(call, "customer", say.greetingOut[call.customer_lang](call), origin);
}

// ----------------------------------------------------------------------------
// A customer calls the shared Cuadrix number.
// ----------------------------------------------------------------------------

type Contact = { business_id: string; customer_id: string; at: string | null };

/** Which businesses were in touch with this number lately (chats and calls through Cuadrix), latest first. */
async function contactsOf(db: SupabaseClient, phone: string): Promise<Contact[]> {
  const since = new Date(Date.now() - 180 * 24 * 3600 * 1000).toISOString();
  const [chats, calls] = await Promise.all([
    db.from("conversations").select("business_id, customer_id, last_outbound_at, last_message_at").eq("phone", phone).limit(100),
    db.from("phone_calls").select("business_id, customer_id, created_at").eq("customer_phone", phone).order("created_at", { ascending: false }).limit(100),
  ]);
  return businessesForCaller([
    ...(chats.data ?? []).map((c) => ({ business_id: c.business_id, customer_id: c.customer_id, at: c.last_outbound_at ?? c.last_message_at })),
    ...(calls.data ?? []).map((c) => ({ business_id: c.business_id, customer_id: c.customer_id, at: c.created_at })),
  ].filter((c) => c.at && c.at >= since));
}

const unknownCaller = (origin: string) => unknownMenu(`${origin}/api/twilio/voice/help-key`);

/** The language a customer hears: as on the owner's last call to them, else the one saved for them. */
async function customerLangOf(db: SupabaseClient, customerId: string): Promise<CallLang> {
  const [{ data: customer }, { data: last }] = await Promise.all([
    db.from("customers").select("language").eq("id", customerId).maybeSingle(),
    db.from("phone_calls").select("customer_lang").eq("customer_id", customerId).eq("direction", "out")
      .order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  return (last?.customer_lang ?? customer?.language) === "es" ? "es" : "en";
}

/**
 * Someone called the Cuadrix number: connect a customer with their business (or ask which
 * one), and take a message for Cuadrix from an owner. Every call starts in the language we
 * know for them and offers the other one. `picked`: the one they chose with a key.
 */
export async function incomingCall(db: SupabaseClient, from: string, sid: string, origin: string, picked?: CallLang): Promise<string> {
  const phone = callablePhone(from);
  const contacts = phone ? await contactsOf(db, phone) : [];
  const owner = phone ? await ownerOf(db, phone) : null;
  if (owner && !contacts.length) return askForMessage(db, from, picked ?? owner.lang, origin, !picked);
  if (!phone || !contacts.length) return unknownCaller(origin);
  const l = picked ?? owner?.lang ?? await customerLangOf(db, contacts[0].customer_id);
  if (contacts.length === 1 && !owner) return offerThenGo(l, `${origin}/api/twilio/voice/incoming-go?b=${contacts[0].business_id}&lang=${l}`);
  const { data: names } = await db.from("businesses").select("id, name").in("id", contacts.map((c) => c.business_id));
  const menu = (owner ? `${messageWords.menu[l]} ` : "") + contacts.map((c, i) => say.pick[l](names?.find((n) => n.id === c.business_id)?.name ?? "Cuadrix", i + FIRST_PICK)).join(" ");
  const order = contacts.map((c) => c.business_id).join(",");
  const tag = owner ? lupeTag : sayTag;
  return twiml(gatherTag(`${origin}/api/twilio/voice/incoming-key?pick=${order}&lang=${l}`, offerOther(l, tag) + tag(l, menu)), HANGUP);
}

/** The caller pressed a key in the menu: a language, Cuadrix's help or a business. */
export async function incomingPick(db: SupabaseClient, from: string, sid: string, pick: string, digit: string, origin: string, menuLang: string | null): Promise<string> {
  const phone = callablePhone(from);
  const shown = lang(menuLang);
  const owner = phone && digit === HELP_KEY ? await ownerOf(db, phone) : null;
  if (owner) return askForMessage(db, from, shown, origin);
  return incomingGo(db, from, sid, pick.split(",")[Number(digit) - FIRST_PICK] ?? "", langOfKey(digit) ?? shown, origin);
}

/** Connects a customer with a business they were in touch with. Anything else starts again, in the same language. */
export async function incomingGo(db: SupabaseClient, from: string, sid: string, businessId: string, picked: string | null, origin: string): Promise<string> {
  const phone = callablePhone(from);
  const contact = phone && businessId ? (await contactsOf(db, phone)).find((c) => c.business_id === businessId) : null;
  if (!phone || !contact) return incomingCall(db, from, sid, origin, lang(picked));
  return connectIncoming(db, contact, phone, sid, origin, lang(picked));
}

async function connectIncoming(db: SupabaseClient, contact: Contact, phone: string, sid: string, origin: string, customerLang: CallLang): Promise<string> {
  const [{ data: business }, { data: customer }, { data: lastOut }, { data: lastWithThem }] = await Promise.all([
    db.from("businesses").select("id, name, phone, owner_language").eq("id", contact.business_id).maybeSingle(),
    db.from("customers").select("id, name").eq("id", contact.customer_id).maybeSingle(),
    db.from("phone_calls").select("owner_lang").eq("business_id", contact.business_id).eq("direction", "out")
      .order("created_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("phone_calls").select("owner_lang").eq("customer_id", contact.customer_id).eq("direction", "out")
      .order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (!business || !customer) return unknownCaller(origin);
  // As on the owner's last call to this customer. Never called them: the language the
  // owner last called anyone in, else the one they signed up with.
  const ownerLang = lang(lastWithThem?.owner_lang ?? lastOut?.owner_lang ?? business.owner_language);
  const names = { business: business.name as string, customer: customer.name as string };
  const away = async () => {
    await missed(db, business.id, customer.id, names.customer, origin);
    return twiml(sayTag(customerLang, say.ownerAway[customerLang](names)), HANGUP);
  };
  const ownerPhone = callablePhone(business.phone);
  if (!ownerPhone || ownerPhone === phone || ownerPhone === WHATSAPP_NUMBER || await spendCeilingReached(business.id)) return away();
  const now = new Date().toISOString();
  const translated = ownerLang !== customerLang;
  const call = await createCall(db, {
    business_id: business.id, customer_id: customer.id, direction: "in", translated,
    owner_phone: ownerPhone, customer_phone: phone, owner_lang: ownerLang, customer_lang: customerLang,
    customer_sid: sid, customer_answered_at: now,
  });
  if (!call || call === "busy") return away();
  if (!translated) {
    // Same language: just connect the two phones.
    return twiml(`<Dial timeout="${RING_SECONDS}" timeLimit="${MAX_CALL_SECONDS}" callerId="${WHATSAPP_NUMBER}" method="POST" action="${xml(hook(origin, "dialed", call.id))}"><Number>${ownerPhone}</Number></Dial>`);
  }
  const ownerSid = await ring(call, "owner", origin);
  if (!ownerSid) {
    await endCall(db, call.id, "customer", { origin });
    return twiml(sayTag(customerLang, say.ownerAway[customerLang](names)), HANGUP);
  }
  await db.from("phone_calls").update({ owner_sid: ownerSid }).eq("id", call.id);
  return relay(call, "customer", say.greetingIn[customerLang](names), origin);
}

/** A same-language call finished (or the owner didn't pick up). */
export async function dialFinished(db: SupabaseClient, callId: string, status: string, seconds: number, origin: string): Promise<string> {
  const call = await loadCall(db, callId);
  if (!call) return twiml(HANGUP);
  if (status === "completed") {
    await db.from("phone_calls").update({ owner_answered_at: new Date(Date.now() - seconds * 1000).toISOString() }).eq("id", call.id).is("owner_answered_at", null);
  }
  await endCall(db, call.id, "customer", { origin });
  return status === "completed" ? twiml(HANGUP) : twiml(sayTag(call.customer_lang, say.ownerAway[call.customer_lang](call)), HANGUP);
}

/** Tells the owner about a call they missed: a notification in the store app and a WhatsApp. */
async function missed(db: SupabaseClient, businessId: string, customerId: string, customer: string, origin: string) {
  try {
    await notifyBusiness(businessId, { kind: "missedCall", customer, url: `/customers/${customerId}` }, db);
    const { data: b } = await db.from("businesses").select("phone, owner_language").eq("id", businessId).maybeSingle();
    const ownerPhone = callablePhone(b?.phone);
    if (!ownerPhone) return;
    const l = lang(b?.owner_language);
    const sent = await sendWhatsApp(ownerPhone, {
      template: "owner_alert", lang: l,
      values: { "1": templateValue(customer), "2": l === "es" ? "📞 Te llamó por Cuadrix y no contestaste." : "📞 They called you through Cuadrix and you missed it.", "3": `${origin}/customers/${customerId}` },
    });
    if (sent.ok) await logUsage(businessId, "whatsapp", 1, whatsappCostMicros(true));
  } catch (e) {
    console.error("missed call notice failed", e);
  }
}

// ----------------------------------------------------------------------------
// The end of a call.
// ----------------------------------------------------------------------------

/**
 * One side hung up, didn't answer, or was cut off: ends the other side too, and
 * writes down what the call cost. Safe to call more than once; only the first counts.
 */
export async function endCall(db: SupabaseClient, callId: string, side: Side, opts: { tellOther?: boolean; origin?: string } = {}) {
  const call = await loadCall(db, callId);
  if (!call || call.status === "ended") return;
  const now = new Date();
  const { data: ended } = await db.from("phone_calls").update({ status: "ended", ended_at: now.toISOString() }).eq("id", call.id).neq("status", "ended").select("*");
  if (!ended?.length) return;
  const final = ended[0] as PhoneCall;
  // Nothing that was said stays behind.
  await db.from("call_lines").delete().eq("call_id", call.id);

  const seconds = (from: string | null) => (from ? (now.getTime() - new Date(from).getTime()) / 1000 : 0);
  const cost = callCostMicros({
    ownerSeconds: seconds(final.owner_answered_at), customerSeconds: seconds(final.customer_answered_at),
    direction: final.direction, translated: final.translated,
  });
  const talked = Math.max(seconds(final.owner_answered_at), seconds(final.customer_answered_at));
  if (cost > 0) await logUsage(call.business_id, "call", talked, cost);

  if (opts.tellOther !== false) {
    if (side === "customer" && final.owner_sid) {
      const l = final.owner_lang;
      if (!final.owner_answered_at) await changeCall(final.owner_sid, { Status: "completed" });
      else await changeCall(final.owner_sid, { Twiml: twiml(sayTag(l, (final.customer_answered_at ? say.customerLeft : say.noAnswer)[l](call)), HANGUP) });
    }
    if (side === "owner" && final.customer_sid) {
      const l = final.customer_lang;
      const away = final.direction === "in" && !final.owner_answered_at;
      if (!final.customer_answered_at) await changeCall(final.customer_sid, { Status: "completed" });
      else await changeCall(final.customer_sid, { Twiml: twiml(sayTag(l, away ? say.ownerAway[l](call) : say.ownerLeft[l]()), HANGUP) });
    }
  }
  if (final.direction === "in" && !final.owner_answered_at) await missed(db, call.business_id, call.customer_id, call.customer, opts.origin ?? "https://cuadrix.app");
}

/** The live translator stopped by itself (not a hang up): say so before the line drops. */
/** Twilio refused the faster listening settings: connect this side again without them. Null when the call is over. */
export async function relayPlain(db: SupabaseClient, callId: string, side: Side, origin: string): Promise<string | null> {
  const call = await loadCall(db, callId);
  if (!call || call.status === "ended") return null;
  const out = call.direction === "out";
  const greeting = side === "owner"
    ? (out ? say.ownerCalling : say.ownerConnected)[call.owner_lang](call)
    : (out ? say.greetingOut : say.greetingIn)[call.customer_lang](call);
  return relay(call, side, greeting, origin, true);
}

export async function relayFailed(db: SupabaseClient, callId: string, side: Side): Promise<string> {
  const call = await loadCall(db, callId);
  const l = call ? (side === "owner" ? call.owner_lang : call.customer_lang) : "en";
  return twiml(sayTag(l, say.failed[l]()), HANGUP);
}

// ----------------------------------------------------------------------------
// Sentences on their way to the other side.
// ----------------------------------------------------------------------------

/** Wakes the other side right away when both live connections are on the same server. */
const wake = new Map<string, () => void>();
export function onLine(callId: string, side: Side, fn: () => void): () => void {
  const key = `${callId}:${side}`;
  wake.set(key, fn);
  return () => { if (wake.get(key) === fn) wake.delete(key); };
}

/** Leaves a sentence for one side; their connection picks it up and says it. */
export async function sendLine(db: SupabaseClient, callId: string, to: Side, body: string) {
  const text = body.trim().slice(0, 4000);
  if (!text) return;
  const { error } = await db.from("call_lines").insert({ call_id: callId, to_side: to, body: text });
  if (error) throw error;
  wake.get(`${callId}:${to}`)?.();
}

/** Takes the sentences waiting for one side, oldest first. They are deleted as they are read. */
export async function takeLines(db: SupabaseClient, callId: string, side: Side): Promise<{ text: string; at: number }[]> {
  const { data, error } = await db.from("call_lines").delete().eq("call_id", callId).eq("to_side", side).select("id, body, created_at");
  if (error) throw error;
  return (data ?? []).sort((a, b) => Number(a.id) - Number(b.id)).map((l) => ({ text: l.body as string, at: Date.parse(l.created_at) }));
}

/** Saves how long each step took on one side of a call (only milliseconds). */
export async function saveTiming(db: SupabaseClient, callId: string, side: Side, timing: CallTiming) {
  const { error } = await db.from("phone_calls").update({ [`${side}_timing`]: timing }).eq("id", callId);
  if (error) console.error("call timing not saved", error.message);
}
