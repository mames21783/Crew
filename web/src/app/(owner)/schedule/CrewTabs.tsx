import Link from "next/link";
import type { Dict } from "@/lib/dictionary";

/** Calendar, Hours and Your team side by side, the same on all three screens, so no one has to find the way back. */
export function CrewTabs({ t, at }: { t: Dict; at: "schedule" | "hours" | "team" }) {
  const tabs = [
    { key: "schedule", href: "/schedule", label: t.crewTabCalendar, icon: "📅" },
    { key: "hours", href: "/hours", label: t.hoursTitle, icon: "⏱️" },
    { key: "team", href: "/team", label: t.crewTabTeam, icon: "👷" },
  ];
  return (
    <nav aria-label={t.scheduleTitle} data-testid="crew-tabs" className="mx-4 mb-4 grid grid-cols-3 gap-1 rounded-2xl bg-gray-200/70 p-1">
      {tabs.map((x) => (
        <Link key={x.key} href={x.href} aria-current={x.key === at ? "page" : undefined}
          className={`rounded-xl py-2 text-center text-sm font-bold ${x.key === at ? "bg-white text-brand shadow-sm" : "text-muted"}`}>
          <span aria-hidden="true">{x.icon}</span> {x.label}
        </Link>
      ))}
    </nav>
  );
}
