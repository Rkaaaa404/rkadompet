import {
  dayNumberOf,
  fullDayNameId,
  shortMonthNameId,
} from "@/components/ringkasan/format";
import { Stamp, STAMP_WORD } from "@/components/stamp";
import type { AllowanceDay } from "@/lib/ledger";
import { formatRb } from "@/lib/money";
import type { TransactionListItem } from "@/lib/services/transactions";
import { TxnRow } from "./txn-row";

export interface DayGroupProps {
  date: string;
  today: string;
  dayInfo: AllowanceDay | null;
  firstTxnDate: string | null;
  transactions: readonly TransactionListItem[];
  fixedCategoryIds: ReadonlySet<number>;
}

function formatDayShortHeading(dateStr: string): string {
  const dayName = fullDayNameId(dateStr);
  const day = dayNumberOf(dateStr);
  const monthShort = shortMonthNameId(dateStr.slice(0, 7));
  return `${dayName}, ${day} ${monthShort}`;
}

export function DayGroup({
  date,
  today,
  dayInfo,
  firstTxnDate,
  transactions,
  fixedCategoryIds,
}: DayGroupProps) {
  const isToday = date === today;
  const daySpent = dayInfo?.spent ?? 0;
  const showStamp =
    !isToday &&
    dayInfo !== null &&
    dayInfo.stamp !== null &&
    date < today &&
    firstTxnDate !== null &&
    date >= firstTxnDate;

  return (
    <section
      id={`hari-${date}`}
      aria-labelledby={`hari-heading-${date}`}
      className="scroll-mt-16 lg:scroll-mt-6"
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <h2
          id={`hari-heading-${date}`}
          className="font-display text-[16px] leading-snug font-extrabold tracking-[-0.01em] text-ink"
        >
          {formatDayShortHeading(date)}
        </h2>
        <div className="flex shrink-0 items-center gap-2">
          <span className="text-xs font-medium tabular-nums text-mute">
            {formatRb(daySpent)} harian
          </span>
          {isToday ? (
            <span className="rounded-full bg-violet-tint px-2.5 py-0.5 text-[11px] leading-tight font-bold text-violet">
              jalan
            </span>
          ) : showStamp && dayInfo.stamp !== null ? (
            <Stamp
              kind={dayInfo.stamp}
              size={20}
              label={STAMP_WORD[dayInfo.stamp]}
            />
          ) : null}
        </div>
      </div>

      <ul>
        {transactions.map((txn) => (
          <TxnRow
            key={txn.id}
            txn={txn}
            fixedCategoryIds={fixedCategoryIds}
          />
        ))}
      </ul>
    </section>
  );
}
