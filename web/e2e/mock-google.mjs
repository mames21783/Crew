// A stand-in for Google sign-in and the Business Profile APIs, for click-through tests only.
// GET /last shows what the app posted (replies, revoked tokens).
import http from "node:http";

const port = Number(process.env.MOCK_GOOGLE_PORT || 4030);
const LOCATION = "locations/222";
const reviews = [
  { name: `${LOCATION}/reviews/r1`, starRating: 5, comment: "Great painters, the house looks new and the crew was very clean.",
    createTime: "2026-12-18T15:00:00Z", reviewer: { displayName: "Linda Test" } },
  { name: `${LOCATION}/reviews/r2`, starRating: 4, comment: "Muy buen trabajo, solo llegaron un poco tarde.",
    createTime: "2026-12-10T15:00:00Z", reviewer: { displayName: "Pedro Test" },
    reviewReply: { comment: "¡Gracias Pedro!", updateTime: "2026-12-11T15:00:00Z", state: "APPROVED" } },
];
const last = { replies: [], revoked: [], tokens: 0 };

const json = (res, status, body) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
const read = (req) => new Promise((ok) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => ok(b)); });

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${port}`);
  const body = await read(req);
  if (url.pathname === "/last") return json(res, 200, last);
  if (url.pathname === "/auth") {
    const back = new URL(url.searchParams.get("redirect_uri"));
    back.searchParams.set("code", "mock-code");
    back.searchParams.set("state", url.searchParams.get("state") ?? "");
    res.writeHead(302, { location: back.toString() });
    return res.end();
  }
  if (url.pathname === "/token") {
    const f = new URLSearchParams(body);
    last.tokens += 1;
    if (f.get("client_secret") !== "mock-secret") return json(res, 401, { error: "invalid_client" });
    if (f.get("grant_type") === "authorization_code") {
      if (f.get("code") !== "mock-code") return json(res, 400, { error: "invalid_grant" });
      return json(res, 200, { access_token: "at-mock", refresh_token: "rt-mock", expires_in: 3600, scope: "https://www.googleapis.com/auth/business.manage" });
    }
    if (f.get("refresh_token") === "rt-mock") return json(res, 200, { access_token: "at-mock", expires_in: 3600 });
    return json(res, 400, { error: "invalid_grant" });
  }
  if (url.pathname === "/revoke") { last.revoked.push(new URLSearchParams(body).get("token")); return json(res, 200, {}); }
  if (req.headers.authorization !== "Bearer at-mock") return json(res, 401, { error: { status: "UNAUTHENTICATED" } });
  if (url.pathname === "/mybusinessaccountmanagement.googleapis.com/v1/accounts") return json(res, 200, { accounts: [{ name: "accounts/111" }] });
  if (url.pathname === "/mybusinessbusinessinformation.googleapis.com/v1/accounts/111/locations") {
    return json(res, 200, { locations: [{ name: LOCATION, title: "Rivera Painting TEST", storefrontAddress: { addressLines: ["1 Main St"], locality: "White Plains" } }] });
  }
  if (url.pathname === `/businessprofilereviews.googleapis.com/v1alpha/${LOCATION}/reviews`) return json(res, 200, { reviews, totalSize: reviews.length });
  const m = /^\/businessprofilereviews\.googleapis\.com\/v1alpha\/(locations\/222\/reviews\/\w+)\/reply$/.exec(url.pathname);
  if (m && req.method === "PATCH") {
    const r = reviews.find((x) => x.name === m[1]);
    if (!r) return json(res, 404, {});
    const { comment } = JSON.parse(body);
    r.reviewReply = { name: `${m[1]}/reply`, comment, updateTime: new Date().toISOString(), state: "APPROVED" };
    last.replies.push({ name: m[1], comment });
    return json(res, 200, r.reviewReply);
  }
  json(res, 404, { error: { status: "NOT_FOUND", path: url.pathname } });
}).listen(port, "127.0.0.1", () => console.log(`mock google on ${port}`));
