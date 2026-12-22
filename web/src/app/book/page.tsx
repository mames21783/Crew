import { redirect } from "next/navigation";

/** English address for the booking page. */
export default function BookEnglish() {
  redirect("/cita?lang=en");
}
