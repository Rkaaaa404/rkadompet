import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/brand/wordmark";
import { formatMonthId, shiftMonth } from "@/lib/dates";
import { formatPlainIDR, monthNameId, shortMonthYearId } from "./format";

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

export interface PhoneNavyHeaderProps {
  month: string;
  base: number;
  netExpenses: number;
}

export function PhoneNavyHeader({
  month,
  base,
  netExpenses,
}: PhoneNavyHeaderProps) {
  const prevMonth = shiftMonth(month, -1);
  const nextMonth = shiftMonth(month, 1);
  const sisa = base - netExpenses;

  return (
    <header className="-mx-4 -mt-4 bg-navy px-4 pt-4 pb-12 text-white lg:hidden">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/"
          aria-label="rkadompet, kembali ke Ringkasan"
          className="rounded-lg focus-visible:outline-sun"
        >
          <Wordmark tone="navy" className="text-[19px]" />
        </Link>

        <nav
          aria-label="Pilih bulan"
          className="flex items-center gap-0.5 text-sm font-bold text-white"
        >
          <Link
            href={`/?m=${prevMonth}`}
            aria-label={`Bulan sebelumnya (${formatMonthId(prevMonth)})`}
            className="flex h-9 w-9 items-center justify-center rounded-full text-on-navy transition-colors hover:bg-navy-2 hover:text-white focus-visible:outline-sun"
          >
            <ChevronLeftIcon className="h-4 w-4" />
          </Link>
          <span className="px-1 font-display text-[14px] font-extrabold tracking-[-0.01em] text-white">
            {shortMonthYearId(month)}
          </span>
          <Link
            href={`/?m=${nextMonth}`}
            aria-label={`Bulan berikutnya (${formatMonthId(nextMonth)})`}
            className="flex h-9 w-9 items-center justify-center rounded-full text-on-navy transition-colors hover:bg-navy-2 hover:text-white focus-visible:outline-sun"
          >
            <ChevronRightIcon className="h-4 w-4" />
          </Link>
        </nav>
      </div>

      <h1 className="mt-3 font-display text-[32px] leading-tight font-extrabold tracking-[-0.02em] text-white">
        {monthNameId(month)}
      </h1>

      <dl className="mt-3 grid grid-cols-3 gap-3">
        <div>
          <dt className="text-xs text-on-navy">Uang bulan ini</dt>
          <dd className="num mt-0.5 text-[18px] leading-snug text-hemat-light">
            {formatPlainIDR(base)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-on-navy">Keluar</dt>
          <dd className="num mt-0.5 text-[18px] leading-snug text-white">
            {formatPlainIDR(netExpenses)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-on-navy">Sisa</dt>
          <dd
            className={`num mt-0.5 text-[18px] leading-snug ${
              sisa >= 0 ? "text-hemat-light" : "text-jebol-light"
            }`}
          >
            {formatPlainIDR(sisa)}
          </dd>
        </div>
      </dl>
    </header>
  );
}

export interface LaptopTitleRowProps {
  month: string;
  rightSlot?: ReactNode;
}

export function LaptopTitleRow({ month, rightSlot }: LaptopTitleRowProps) {
  const prevMonth = shiftMonth(month, -1);
  const nextMonth = shiftMonth(month, 1);

  return (
    <header className="mb-6 hidden items-center justify-between gap-6 lg:flex">
      <div className="flex items-center gap-2">
        <Link
          href={`/?m=${prevMonth}`}
          aria-label={`Bulan sebelumnya (${formatMonthId(prevMonth)})`}
          className="flex h-10 w-10 items-center justify-center rounded-full text-mute transition-colors hover:bg-rule/60 hover:text-ink"
        >
          <ChevronLeftIcon className="h-5 w-5" />
        </Link>
        <h1 className="font-display text-[32px] leading-tight font-extrabold tracking-[-0.02em] text-ink">
          {formatMonthId(month)}
        </h1>
        <Link
          href={`/?m=${nextMonth}`}
          aria-label={`Bulan berikutnya (${formatMonthId(nextMonth)})`}
          className="flex h-10 w-10 items-center justify-center rounded-full text-mute transition-colors hover:bg-rule/60 hover:text-ink"
        >
          <ChevronRightIcon className="h-5 w-5" />
        </Link>
      </div>

      {rightSlot ? <div className="min-w-0 shrink-0">{rightSlot}</div> : null}
    </header>
  );
}

export interface LaptopFiguresRowProps {
  base: number;
  netExpenses: number;
}

export function LaptopFiguresRow({ base, netExpenses }: LaptopFiguresRowProps) {
  const sisa = base - netExpenses;

  return (
    <dl className="hidden grid-cols-3 gap-3 lg:grid">
      <div className="rounded-xl border border-rule bg-card px-4 py-3">
        <dt className="text-xs text-mute">Uang bulan ini</dt>
        <dd className="num mt-1 text-[20px] leading-snug text-hemat-ink">
          {formatPlainIDR(base)}
        </dd>
      </div>
      <div className="rounded-xl border border-rule bg-card px-4 py-3">
        <dt className="text-xs text-mute">Keluar</dt>
        <dd className="num mt-1 text-[20px] leading-snug text-ink">
          {formatPlainIDR(netExpenses)}
        </dd>
      </div>
      <div className="rounded-xl border border-rule bg-card px-4 py-3">
        <dt className="text-xs text-mute">Sisa</dt>
        <dd
          className={`num mt-1 text-[20px] leading-snug ${
            sisa >= 0 ? "text-hemat-ink" : "text-jebol-ink"
          }`}
        >
          {formatPlainIDR(sisa)}
        </dd>
      </div>
    </dl>
  );
}
