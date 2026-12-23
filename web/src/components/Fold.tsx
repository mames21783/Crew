import type { ReactNode } from "react";
import { ChevronRightIcon } from "./Icons";

/**
 * One row that opens to show what's inside, so a page starts short.
 * What's inside stays in the form while closed, and MissingGuide opens it when a box in it needs fixing.
 */
export function Fold({ icon, title, sub, warn = false, badge, open = false, testId, className = "", children }: {
  icon?: string;
  title: string;
  /** What's inside, or what's already filled in. */
  sub?: string;
  /** `sub` is something the owner still has to do. */
  warn?: boolean;
  badge?: ReactNode;
  open?: boolean;
  testId?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <details open={open} data-testid={testId} className={`group/fold ${className}`}>
      <summary className="card flex min-h-14 cursor-pointer list-none items-center gap-3 py-3 group-open/fold:border-brand/40 active:bg-gray-50 [&::-webkit-details-marker]:hidden">
        {icon && <span className="text-xl" aria-hidden="true">{icon}</span>}
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{title}</span>
          {sub && <span className={`block text-[13px] ${warn ? "font-medium text-amber-800" : "text-muted"}`}>{sub}</span>}
        </span>
        {badge}
        <ChevronRightIcon className="h-5 w-5 shrink-0 text-[#b5bfba] transition-transform group-open/fold:rotate-90" />
      </summary>
      {children}
    </details>
  );
}
