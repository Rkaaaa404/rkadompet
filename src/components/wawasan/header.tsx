import Link from "next/link";
import { shortMonthYearId } from "@/components/ringkasan/format";
import { formatMonthId, shiftMonth } from "@/lib/dates";
import { linkHref } from "./format";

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

export interface WawasanHeaderProps {
  month: string;
  lihat: "kategori" | "kelompok";
}

export function WawasanHeader({ month, lihat }: WawasanHeaderProps) {
  const prevMonth = shiftMonth(month, -1);
  const nextMonth = shiftMonth(month, 1);
  const linkClass =
    "flex h-9 w-9 items-center justify-center rounded-full text-mute transition-colors hover:bg-rule/60 hover:text-ink";

  return (
    <header className="flex items-center justify-between gap-4">
      <h1 className="font-display text-[28px] leading-tight font-extrabold tracking-[-0.02em] text-ink lg:text-[32px]">
        Wawasan
      </h1>

      <nav aria-label="Pilih bulan" className="flex items-center gap-0.5">
        <Link
          href={linkHref(prevMonth, lihat)}
          aria-label={`Bulan sebelumnya (${formatMonthId(prevMonth)})`}
          className={linkClass}
        >
          <ChevronLeftIcon className="h-4 w-4" />
        </Link>
        <span className="px-1 font-display text-[15px] font-extrabold tracking-[-0.01em] text-ink">
          <span className="lg:hidden">{shortMonthYearId(month)}</span>
          <span className="max-lg:hidden">{formatMonthId(month)}</span>
        </span>
        <Link
          href={linkHref(nextMonth, lihat)}
          aria-label={`Bulan berikutnya (${formatMonthId(nextMonth)})`}
          className={linkClass}
        >
          <ChevronRightIcon className="h-4 w-4" />
        </Link>
      </nav>
    </header>
  );
}
