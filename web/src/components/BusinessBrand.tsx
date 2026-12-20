import { brand } from "@/config/brand";
import { formatPhone } from "@/lib/phone";

/**
 * The owner's logo, business name and phone, at the top of every page their
 * customers see (estimates, invoices, signing). Without a logo, just the name.
 */
export function BusinessBrand({ name, phone, logoUrl }: { name: string; phone?: string | null; logoUrl?: string | null }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-1.5">
      {logoUrl && (
        // A plain <img>: logos come from Supabase storage and are already small.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt={name} className="h-12 max-w-[170px] object-contain object-left" />
      )}
      <div className="min-w-0">
        <p className="text-base font-bold break-words text-brand-dark">{name}</p>
        {phone && (
          <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="text-xs text-muted">
            {formatPhone(phone)}
          </a>
        )}
      </div>
    </div>
  );
}

/** The small "via Cuadrix" line at the bottom of customer pages. */
export function ViaBrand() {
  return (
    <p className="mt-6 text-center font-sans text-[11px] text-gray-400">
      via <a href="https://cuadrix.app" className="font-semibold text-gray-500">{brand.name}</a>
    </p>
  );
}
