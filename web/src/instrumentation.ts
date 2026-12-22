import type { Instrumentation } from "next";

/**
 * Click-through test only: "next dev" can't open WebSockets, so the live side of
 * translated calls gets its own local port there. Never runs in a deployed app.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "development" || !process.env.CALL_RELAY_TEST_PORT) return;
  const { WebSocketServer } = await import("ws");
  const { handleRelay } = await import("@/lib/call-relay");
  new WebSocketServer({ host: "127.0.0.1", port: Number(process.env.CALL_RELAY_TEST_PORT) }).on("connection", (ws) => handleRelay(ws));
}

// Server crashes (a page or action that threw) go to Cuadrix HQ -> Errors.
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { logAppError } = await import("@/lib/health");
    const e = err as { message?: string; stack?: string; digest?: string };
    const ua = request.headers["user-agent"];
    const { describeDevice } = await import("@/lib/problem-rules");
    await logAppError({
      source: "server",
      message: String(e?.message ?? err),
      stack: `${String(e?.stack ?? "")}\n(${context.routeType} ${context.routePath})`.trim(),
      path: String(request.path ?? "").slice(0, 500),
      digest: String(e?.digest ?? ""),
      device: describeDevice(Array.isArray(ua) ? ua[0] : ua),
    });
  } catch (error) {
    console.error("onRequestError logging failed", error);
  }
};
