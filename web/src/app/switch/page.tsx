import { redirect } from "next/navigation";

/** English address for the switch page: /switch?from=jobber → /cambiate?lang=en&de=jobber */
export default async function SwitchEnglish({ searchParams }: PageProps<"/switch">) {
  const { from } = await searchParams;
  const app = typeof from === "string" ? `&de=${encodeURIComponent(from)}` : "";
  redirect(`/cambiate?lang=en${app}`);
}
