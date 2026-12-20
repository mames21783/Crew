import { getMembership } from "@/lib/data";
import { csv1099 } from "@/lib/papers";
import { yearTotals } from "@/lib/papers-data";
import { todayIso } from "@/lib/schedule";

/** The year's 1099 list as a file (CSV) for the accountant. */
export async function GET(request: Request) {
  const membership = await getMembership();
  if (!membership || (membership.role !== "owner" && membership.role !== "office")) return new Response("Not allowed", { status: 403 });
  const thisYear = Number(todayIso().slice(0, 4));
  const asked = Number(new URL(request.url).searchParams.get("year"));
  const year = asked >= 2024 && asked <= thisYear ? asked : thisYear;
  const { rows } = await yearTotals(year);
  return new Response(csv1099(rows, year), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="1099-${year}.csv"`,
      "cache-control": "no-store",
    },
  });
}
