import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { clean } from "./env";

/** The Claude model Cuadrix uses. */
export const AI_MODEL = "claude-opus-5-5";

/** Live phone calls: the quickest Claude model, because every second of silence counts. */
export const AI_CALL_MODEL = "claude-haiku-5-5";

const apiKey = clean(process.env.ANTHROPIC_API_KEY, "ANTHROPIC_API_KEY");

/** True when the Claude key is set in the environment (it may still be wrong). */
export const aiConfigured = apiKey.length > 0;

let client: Anthropic | null = null;
export function ai(): Anthropic {
  if (!aiConfigured) throw new Error("ANTHROPIC_API_KEY is not set");
  client ??= new Anthropic({ apiKey, maxRetries: 2, timeout: 60_000 });
  return client;
}

export type AiProblem = "missing" | "invalid" | "credits" | "busy" | "other";

/** Sort a Claude error into something an owner can act on. Never includes the key. */
export function aiProblem(error: unknown): AiProblem {
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) return "invalid";
  if (error instanceof Anthropic.APIError) {
    if (error.status === 402 || /credit balance/i.test(error.message)) return "credits";
    if (error.status === 429 || error.status === 529 || (error.status ?? 0) >= 500) return "busy";
  }
  return "other";
}

/** A tiny real request, to prove the key and the credits work. Costs a fraction of a cent. */
export async function checkAi(): Promise<{ ok: true } | { ok: false; problem: AiProblem }> {
  if (!aiConfigured) return { ok: false, problem: "missing" };
  try {
    const res = await ai().messages.create({
      model: AI_MODEL,
      max_tokens: 200,
      output_config: { effort: "low" },
      messages: [{ role: "user", content: "Reply with the single word: ok" }],
    });
    return res.content.some((b) => b.type === "text") ? { ok: true } : { ok: false, problem: "other" };
  } catch (error) {
    console.error("AI check failed", error instanceof Anthropic.APIError ? `${error.status} ${error.type}` : error);
    return { ok: false, problem: aiProblem(error) };
  }
}
