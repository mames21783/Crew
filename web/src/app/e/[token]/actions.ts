"use server";

import { createClient } from "@/lib/supabase/server";

export type RespondState = { error?: "nameNeeded" | "tryAgain"; done?: "accepted" | "declined" };

export async function respondToEstimate(_prev: RespondState, formData: FormData): Promise<RespondState> {
  const token = String(formData.get("token") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const accept = formData.get("choice") === "accept";
  if (!name || name.length > 120) return { error: "nameNeeded" };
  if (!/^[0-9a-f]{32,128}$/.test(token)) return { error: "tryAgain" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("respond_to_estimate", {
    p_token: token,
    p_accept: accept,
    p_name: name,
  });
  if (error) {
    console.error("respond_to_estimate failed", error);
    return { error: "tryAgain" };
  }
  // null means it was already answered; the page will show the answer that stands.
  return data ? { done: data as "accepted" | "declined" } : {};
}
