import type { Dict } from "@/lib/dictionary";
import type { EstimateStatus } from "@/lib/data";

const styles: Record<EstimateStatus, string> = {
  draft: "bg-gray-100 text-gray-700",
  sent: "bg-blue-50 text-blue-700",
  accepted: "bg-brand-light text-brand-dark",
  declined: "bg-red-50 text-red-700",
};

export function StatusBadge({ status, t }: { status: EstimateStatus; t: Dict }) {
  const label = {
    draft: t.statusDraft,
    sent: t.statusSent,
    accepted: t.statusAccepted,
    declined: t.statusDeclined,
  }[status];
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}>
      {label}
    </span>
  );
}
