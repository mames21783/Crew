import type { Dict } from "@/lib/dictionary";
import type { EstimateStatus } from "@/lib/data";

const styles: Record<EstimateStatus, string> = {
  draft: "bg-[#eef1ef] text-muted",
  sent: "bg-blue-100 text-blue-800",
  accepted: "bg-brand-light text-brand-dark",
  declined: "bg-red-100 text-red-800",
};

export function StatusBadge({ status, t }: { status: EstimateStatus; t: Dict }) {
  const label = {
    draft: `📝 ${t.statusDraft}`,
    sent: `📤 ${t.statusSent}`,
    accepted: `✓ ${t.statusAccepted}`,
    declined: `✕ ${t.statusDeclined}`,
  }[status];
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-[3px] text-[11.5px] font-bold whitespace-nowrap ${styles[status]}`}>
      {label}
    </span>
  );
}
