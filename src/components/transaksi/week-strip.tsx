import {
  dayNumberOf,
  dayOfWeekUtc,
  fullDayNameId,
} from "@/components/ringkasan/format";
import { Stamp, STAMP_WORD } from "@/components/stamp";
import type { AllowanceDay } from "@/lib/ledger";
import { formatIDR, formatRb } from "@/lib/money";
import { currentWeekDatesInMonth } from "@/lib/transaction-filters";

const WEEKDAY_LABELS = ["MIN", "SEN", "SEL", "RAB", "KAM", "JUM", "SAB"] as const;

export interface WeekStripProps {
  month: string;
  today: string;
  days: readonly AllowanceDay[];
  firstTxnDate: string | null;
}

export function WeekStrip({
  month,
  today,
  days,
  firstTxnDate,
}: WeekStripProps) {
  const weekDates = currentWeekDatesInMonth(today, month);
  if (weekDates.length === 0) {
    return null;
  }

  const dayByDate = new Map<string, AllowanceDay>();
  for (const day of days) {
    dayByDate.set(day.date, day);
  }

  return (
    <section
      aria-label="Cap minggu ini"
      className="rounded-2xl border border-rule bg-card px-2.5 py-3"
    >
      <div className="grid grid-flow-col auto-cols-fr gap-1 text-center">
        {weekDates.map((date) => {
          const dow = dayOfWeekUtc(date);
          const isSunday = dow === 0;
          const isToday = date === today;
          const isFuture = date > today;
          const dayInfo = dayByDate.get(date);
          const spent = dayInfo?.spent ?? 0;
          const isNoData =
            !isFuture &&
            !isToday &&
            (firstTxnDate === null || date < firstTxnDate);
          const hasStamp =
            !isFuture && !isToday && !isNoData && dayInfo?.stamp != null;
          const dayNum = dayNumberOf(date);

          const statusDesc = isToday
            ? `berjalan, ${formatIDR(spent)}`
            : isFuture
              ? "belum lewat"
              : hasStamp && dayInfo?.stamp
                ? `${STAMP_WORD[dayInfo.stamp]}, ${formatIDR(spent)}`
                : "belum ada data";

          return (
            <a
              key={date}
              href={`#hari-${date}`}
              aria-current={isToday ? "date" : undefined}
              aria-label={`${fullDayNameId(date)}, ${dayNum}: ${statusDesc}`}
              className="flex flex-col items-center gap-1.5 rounded-xl py-1 transition-colors hover:bg-paper"
            >
              <span
                className={`text-[10px] leading-none font-bold tracking-[0.04em] ${
                  isSunday ? "text-jebol" : "text-mute"
                }`}
              >
                {WEEKDAY_LABELS[dow]}
              </span>

              <div className="flex h-[32px] w-[32px] items-center justify-center">
                {isToday ? (
                  <span
                    className="flex h-[30px] w-[30px] items-center justify-center rounded-full border-[1.5px] border-dashed border-violet bg-violet-tint/70 font-stamp text-[10px] leading-none font-bold tabular-nums text-violet"
                    title="Hari ini berjalan"
                  >
                    {formatRb(spent)}
                  </span>
                ) : hasStamp && dayInfo?.stamp ? (
                  <Stamp
                    kind={dayInfo.stamp}
                    size={30}
                    value={formatRb(spent)}
                    label={STAMP_WORD[dayInfo.stamp]}
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="h-[30px] w-[30px] rounded-full border border-rule bg-paper/60"
                  />
                )}
              </div>

              <span
                className={`text-xs leading-none tabular-nums ${
                  isToday ? "font-bold text-violet" : "font-medium text-mute"
                }`}
              >
                {dayNum}
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}
