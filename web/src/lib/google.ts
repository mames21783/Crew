import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { clean } from "@/lib/env";
import { adminClient } from "@/lib/supabase/admin";
import { fitReply, normalizeReviews, shortLocationName, type Review } from "@/lib/google-reviews-rules";

// Google Business Profile: the owner connects their profile once with Google sign-in
// (scope business.manage), then Cuadrix reads their reviews and posts the replies they
// approve. Keys come from Google Cloud -> APIs & Services -> Credentials (OAuth client).
// Nothing here works until Google approves Cuadrix's API access; until then the founder's
// switch in HQ stays off and owners don't see the screen.

const clientId = clean(process.env.GOOGLE_CLIENT_ID, "GOOGLE_CLIENT_ID");
const clientSecret = clean(process.env.GOOGLE_CLIENT_SECRET, "GOOGLE_CLIENT_SECRET");
// Test stand-ins (e2e/mock-google.mjs). Never set in production.
const authUrl = clean(process.env.GOOGLE_AUTH_URL, "GOOGLE_AUTH_URL") || "https://accounts.google.com/o/oauth2/v2/auth";
const tokenUrl = clean(process.env.GOOGLE_TOKEN_URL, "GOOGLE_TOKEN_URL") || "https://oauth2.googleapis.com/token";
const revokeUrl = clean(process.env.GOOGLE_REVOKE_URL, "GOOGLE_REVOKE_URL") || "https://oauth2.googleapis.com/revoke";
const apiBase = clean(process.env.GOOGLE_API_BASE, "GOOGLE_API_BASE").replace(/\/+$/, "");

export const SCOPE = "https://www.googleapis.com/auth/business.manage";

/** True when the Google OAuth client keys are in the environment. */
export const googleConfigured = clientId.length > 0 && clientSecret.length > 0;

function api(host: string, path: string) {
  return apiBase ? `${apiBase}/${host}${path}` : `https://${host}${path}`;
}

// ---------- the refresh token, encrypted at rest ----------

function key() {
  const secret = clean(process.env.GOOGLE_TOKEN_KEY, "GOOGLE_TOKEN_KEY") || clientSecret;
  return createHash("sha256").update(`cuadrix-google-token-v1|${secret}`).digest();
}

export function sealToken(token: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(token, "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), body.toString("base64url")].join(".");
}

export function openToken(sealed: string): string | null {
  try {
    const [v, iv, tag, body] = sealed.split(".");
    if (v !== "v1") return null;
    const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([d.update(Buffer.from(body, "base64url")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

// ---------- problems an owner can act on ----------

/**
 * not_approved: Google hasn't approved Cuadrix yet (or an API isn't turned on).
 * reconnect: the owner removed access, or the sign-in expired.
 * no_profile: the Google account manages no Business Profile.
 * busy / other: try again later.
 */
export type GoogleProblem = "not_approved" | "reconnect" | "no_profile" | "busy" | "other";

export class GoogleError extends Error {
  constructor(public problem: GoogleProblem, public status = 0, detail = "") {
    super(`google ${problem} ${status} ${detail}`.trim());
  }
}

async function problemFrom(res: Response): Promise<GoogleError> {
  const text = await res.text().catch(() => "");
  const s = res.status;
  if (s === 401 || /invalid_grant|UNAUTHENTICATED/.test(text)) return new GoogleError("reconnect", s);
  if (s === 429 && !/quota.*\b0\b|limit: 0/i.test(text)) return new GoogleError("busy", s);
  if (s === 403 || s === 429) return new GoogleError("not_approved", s, text.slice(0, 200));
  if (s >= 500) return new GoogleError("busy", s);
  return new GoogleError("other", s, text.slice(0, 200));
}

// ---------- sign-in ----------

/** Google's consent screen address. `state` ties the answer to this owner. */
export function consentUrl(redirectUri: string, state: string): string {
  const q = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `${authUrl}?${q}`;
}

async function tokenRequest(params: Record<string, string>) {
  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, ...params }),
    cache: "no-store",
  });
  if (!res.ok) throw await problemFrom(res);
  return (await res.json()) as { access_token?: string; refresh_token?: string; expires_in?: number; scope?: string };
}

/** Trade the one-time code for tokens. */
export async function exchangeCode(code: string, redirectUri: string) {
  const t = await tokenRequest({ code, redirect_uri: redirectUri, grant_type: "authorization_code" });
  if (!t.access_token || !t.refresh_token) throw new GoogleError("other", 0, "no refresh token");
  if (t.scope && !t.scope.split(" ").includes(SCOPE)) throw new GoogleError("reconnect", 0, "scope not granted");
  return { accessToken: t.access_token, refreshToken: t.refresh_token };
}

const accessCache = new Map<string, { token: string; until: number }>();

async function accessToken(refreshToken: string): Promise<string> {
  const hit = accessCache.get(refreshToken);
  if (hit && hit.until > Date.now()) return hit.token;
  const t = await tokenRequest({ refresh_token: refreshToken, grant_type: "refresh_token" });
  if (!t.access_token) throw new GoogleError("reconnect");
  accessCache.set(refreshToken, { token: t.access_token, until: Date.now() + Math.max(60, (t.expires_in ?? 3600) - 120) * 1000 });
  return t.access_token;
}

async function call(token: string, url: string, init: RequestInit = {}) {
  const res = await fetch(url, {
    ...init,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...(init.headers ?? {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw await problemFrom(res);
  return res.status === 204 ? {} : ((await res.json().catch(() => ({}))) as Record<string, unknown>);
}

export type GoogleLocation = { account: string; name: string; title: string; address: string };

/** Every Business Profile location the signed-in Google account manages. */
export async function listLocations(token: string): Promise<GoogleLocation[]> {
  const out: GoogleLocation[] = [];
  const accounts = await call(token, api("mybusinessaccountmanagement.googleapis.com", "/v1/accounts?pageSize=20"));
  for (const a of ((accounts.accounts ?? []) as { name?: string }[]).slice(0, 20)) {
    if (!a.name || !/^accounts\/[0-9]+$/.test(a.name)) continue;
    const q = new URLSearchParams({ readMask: "name,title,storefrontAddress", pageSize: "100" });
    const body = await call(token, api("mybusinessbusinessinformation.googleapis.com", `/v1/${a.name}/locations?${q}`));
    for (const l of (body.locations ?? []) as { name?: string; title?: string; storefrontAddress?: { addressLines?: string[]; locality?: string } }[]) {
      const name = shortLocationName(l.name ?? "");
      if (!name) continue;
      const addr = [...(l.storefrontAddress?.addressLines ?? []), l.storefrontAddress?.locality ?? ""].filter(Boolean).join(", ");
      out.push({ account: a.name, name, title: (l.title ?? "").slice(0, 200), address: addr.slice(0, 200) });
    }
  }
  return out;
}

/** Ask Google to forget Cuadrix's access (owner tapped Disconnect). Best effort. */
export async function revoke(refreshToken: string) {
  accessCache.delete(refreshToken);
  try {
    await fetch(revokeUrl, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: refreshToken }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (e) {
    console.error("google revoke failed", e);
  }
}

// ---------- a business's connection ----------

export type Connection = { refreshToken: string; account: string; location: string; title: string };

/** This business's Google connection, or null. Server only (the table has no browser access). */
export async function getConnection(businessId: string): Promise<Connection | null> {
  const db = adminClient();
  if (!db) return null;
  const { data, error } = await db.from("google_connections")
    .select("refresh_token_enc, account_name, location_name, location_title").eq("business_id", businessId).maybeSingle();
  if (error) {
    if (!/does not exist|schema cache/.test(error.message)) console.error("getConnection failed", error.message);
    return null;
  }
  if (!data) return null;
  const refreshToken = openToken(data.refresh_token_enc as string);
  if (!refreshToken) return null;
  return { refreshToken, account: data.account_name as string, location: data.location_name as string, title: data.location_title as string };
}

/** A fresh access token for this connection. */
export function tokenFor(conn: Connection) {
  return accessToken(conn.refreshToken);
}

// ---------- reviews ----------

// The newer Reviews API first; the older v4 one if that isn't open to Cuadrix.
const fallBack = (e: unknown) => e instanceof GoogleError && (e.status === 403 || e.status === 404 || e.status === 400);

/** The location's latest reviews, newest first. Read live from Google every time (never stored). */
export async function listReviews(conn: Connection): Promise<Review[]> {
  const token = await tokenFor(conn);
  try {
    const body = await call(token, api("businessprofilereviews.googleapis.com", `/v1alpha/${conn.location}/reviews?pageSize=50`));
    return normalizeReviews(body);
  } catch (e) {
    if (!conn.account || !fallBack(e)) throw e;
    const q = new URLSearchParams({ pageSize: "50", orderBy: "updateTime desc" });
    const body = await call(token, api("mybusiness.googleapis.com", `/v4/${conn.account}/${conn.location}/reviews?${q}`));
    return normalizeReviews(body);
  }
}

/** Post (or replace) the owner's reply under a review. */
export async function postReply(conn: Connection, reviewName: string, text: string) {
  const comment = fitReply(text);
  const token = await tokenFor(conn);
  try {
    await call(token, api("businessprofilereviews.googleapis.com", `/v1alpha/${reviewName}/reply?updateMask=comment`), {
      method: "PATCH",
      body: JSON.stringify({ name: `${reviewName}/reply`, comment }),
    });
  } catch (e) {
    if (!conn.account || !fallBack(e)) throw e;
    await call(token, api("mybusiness.googleapis.com", `/v4/${conn.account}/${reviewName}/reply`), {
      method: "PUT",
      body: JSON.stringify({ comment }),
    });
  }
  return comment;
}
