import type { Instrumentation } from "next";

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
