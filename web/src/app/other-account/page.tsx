import { redirect } from "next/navigation";
import { NotFoundCard, whoIsHere } from "@/components/NotFoundCard";
import { safeNext } from "@/lib/next-path";

/** A link about the owner's own business, opened in the demo or in admin mode (sent here by lib/supabase/proxy.ts). */
export default async function OtherAccountPage({ searchParams }: PageProps<"/other-account">) {
  const next = safeNext((await searchParams).next) ?? "/home";
  const { kind } = await whoIsHere();
  if (kind !== "demo" && kind !== "support") redirect(next);
  return <NotFoundCard next={next} />;
}
