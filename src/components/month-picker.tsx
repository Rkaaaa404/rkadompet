import Link from "next/link";
import { formatMonthId, shiftMonth } from "@/lib/dates";
import { monthOf, todayJakarta } from "@/lib/money";

interface MonthPickerProps {
  month: string;
  basePath: string;
  extraParams?: Record<string, string | undefined>;
}

function ChevronLeftIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12.5 5L7.5 10L12.5 15" />
    </svg>
  );
}

function ChevronRightIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M7.5 5L12.5 10L7.5 15" />
    </svg>
  );
}

function buildHref(
  basePath: string,
  month: string,
  extraParams?: Record<string, string | undefined>,
): string {
  const sp = new URLSearchParams();
  sp.set("m", month);
  if (extraParams) {
    for (const [k, v] of Object.entries(extraParams)) {
      if (v) {
        sp.set(k, v);
      }
    }
  }
  return `${basePath}?${sp.toString()}`;
}

export function MonthPicker({
  month,
  basePath,
  extraParams,
}: MonthPickerProps) {
  const prevMonth = shiftMonth(month, -1);
  const nextMonth = shiftMonth(month, 1);
  const currentMonth = monthOf(todayJakarta());
  const isNextDisabled = month >= currentMonth;

  return (
    <div className="flex items-center justify-between gap-3">
      <Link
        href={buildHref(basePath, prevMonth, extraParams)}
        aria-label="Bulan sebelumnya"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-rule bg-card text-ink transition-colors hover:border-faint"
      >
        <ChevronLeftIcon className="h-4 w-4" />
      </Link>

      <span className="font-display text-[17px] leading-tight font-extrabold tracking-[-0.01em] text-ink">
        {formatMonthId(month)}
      </span>

      {isNextDisabled ? (
        <button
          type="button"
          disabled
          aria-label="Bulan berikutnya"
          className="flex h-11 w-11 shrink-0 cursor-not-allowed items-center justify-center rounded-xl border border-rule bg-card text-mute opacity-45"
        >
          <ChevronRightIcon className="h-4 w-4" />
        </button>
      ) : (
        <Link
          href={buildHref(basePath, nextMonth, extraParams)}
          aria-label="Bulan berikutnya"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-rule bg-card text-ink transition-colors hover:border-faint"
        >
          <ChevronRightIcon className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}
