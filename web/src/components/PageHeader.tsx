import Link from "next/link";
import { ChevronLeftIcon } from "./Icons";

export function PageHeader({
  title,
  backHref,
  backLabel,
  action,
}: {
  title: string;
  backHref?: string;
  backLabel?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="px-4 pt-4 pb-3">
      <div className="flex min-h-10 items-center gap-2">
        {backHref && (
          <Link href={backHref} aria-label={backLabel}
            className="-ml-2 rounded-full p-2 text-brand active:bg-black/5">
            <ChevronLeftIcon className="h-6 w-6" />
          </Link>
        )}
        <h1 className="flex-1 truncate text-2xl font-bold tracking-tight">{title}</h1>
        {action}
      </div>
    </header>
  );
}
