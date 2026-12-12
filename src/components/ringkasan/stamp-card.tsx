import Link from "next/link";
import { Stamp, STAMP_WORD } from "@/components/stamp";
import type { AllowancePlan, DayStamp, FixedBill } from "@/lib/ledger";
import { formatIDR, formatRb } from "@/lib/money";
import {
  dayNumberOf,
  dayOfWeekUtc,
  fullDayNameId,
  monthNameId,
} from "./format";
import type { StampCounts } from "./hero-card";

const WEEKDAYS = ["MIN", "SEN", "SEL", "RAB", "KAM", "JUM", "SAB"] as const;

const STAMP_STATUS_LABEL: Record<DayStamp, string> = {
  hemat: "Hemat",
  pas: "Pas",
  jebol: "Jebol",
};

export interface StampCardProps {
  month: string;
  today: string;
  plan: AllowancePlan;
  bills: readonly FixedBill[];
  selectedDay: string | null;
  firstTxnDate: string | null;
  visibleCounts: StampCounts;
  record: { month: string; hemat: number } | null;
}

export function StampCard({
  month,
  today,
  plan,
  bills,
  selectedDay,
  firstTxnDate,
  visibleCounts,
  record,
}: StampCardProps) {
  const monthName = monthNameId(month);
  const firstDayOfMonth = `${month}-01`;
  const leadingEmpty = dayOfWeekUtc(firstDayOfMonth);

  const unpaidBillByDueDay = new Map<number, FixedBill>();
  for (const bill of bills) {
    if (
      bill.status !== "paid" &&
      bill.dueDay !== null &&
      !unpaidBillByDueDay.has(bill.dueDay)
    ) {
      unpaidBillByDueDay.set(bill.dueDay, bill);
    }
  }

  return (
    <section aria-labelledby="stamp-card-heading">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="stamp-card-heading"
          className="font-display text-[22px] leading-tight font-extrabold tracking-[-0.02em] text-ink"
        >
          Kartu cap {monthName}
        </h2>

        <p className="text-xs font-semibold tabular-nums text-mute lg:hidden">
          {visibleCounts.hemat}× HEMAT
          {record !== null ? ` · rekor ${record.hemat}×` : ""}
        </p>

        <p className="hidden text-xs font-semibold tabular-nums text-mute lg:block">
          {visibleCounts.hemat}× HEMAT · {visibleCounts.pas}× PAS ·{" "}
          {visibleCounts.jebol}× JEBOL
        </p>
      </div>

      <div className="grid grid-cols-7 gap-1 lg:gap-1.5">
        {WEEKDAYS.map((label, idx) => (
          <div
            key={label}
            className={`pb-1 text-center text-[11px] font-bold tracking-[0.04em] ${
              idx === 0 ? "text-jebol" : "text-mute"
            }`}
          >
            {label}
          </div>
        ))}

        {Array.from({ length: leadingEmpty }, (_, i) => (
          <div key={`empty-${i}`} aria-hidden="true" />
        ))}

        {plan.days.map((day) => {
          const dayNum = dayNumberOf(day.date);
          const isSunday = dayOfWeekUtc(day.date) === 0;
          const isToday = day.date === today;
          const isFuture = day.date > today;
          const isNoData =
            !isFuture &&
            !isToday &&
            (firstTxnDate === null || day.date < firstTxnDate);
          const isFinished =
            !isFuture && !isToday && !isNoData && day.stamp !== null;
          const isSelected = selectedDay === day.date;
          const dueBill = isFuture ? unpaidBillByDueDay.get(dayNum) : undefined;

          const statusText = isToday
            ? "berjalan"
            : isFuture
              ? "belum lewat"
              : isNoData
                ? "belum ada data"
                : day.stamp !== null
                  ? STAMP_STATUS_LABEL[day.stamp]
                  : "belum ada data";

          const ariaLabel = `${fullDayNameId(day.date)}, ${dayNum}: ${statusText}, ${formatIDR(day.spent)}`;

          let surfaceClass = "border border-rule bg-card hover:border-faint";
          if (isToday) {
            surfaceClass =
              "border-[1.5px] border-dashed border-violet bg-violet-tint/60 hover:bg-violet-tint/80";
          } else if (isFuture || isNoData) {
            surfaceClass =
              "border border-rule/80 bg-paper hover:border-faint/80";
          }

          let dayNumColor = isSunday ? "text-jebol" : "text-ink";
          if (isToday) {
            dayNumColor = "text-violet";
          } else if (isFuture || isNoData) {
            dayNumColor = isSunday ? "text-jebol/45" : "text-faint";
          }

          const laptopBillHint =
            dueBill !== undefined
              ? dueBill.expected > 0
                ? `${dueBill.name} ${formatRb(dueBill.expected)}`
                : dueBill.name
              : null;

          return (
            <Link
              key={day.date}
              href={`/?m=${month}&d=${day.date}`}
              scroll={false}
              aria-label={ariaLabel}
              aria-current={isToday ? "date" : undefined}
              className={`relative flex min-h-[46px] flex-col justify-between overflow-hidden rounded-[10px] p-1 transition-colors lg:min-h-[60px] lg:p-1.5 ${surfaceClass} ${
                isSelected ? "ring-2 ring-ink border-transparent" : ""
              }`}
            >
              <span
                className={`relative z-10 text-[11px] leading-none font-bold tabular-nums ${dayNumColor}`}
              >
                {dayNum}
              </span>

              {isFinished && day.stamp !== null ? (
                <div className="flex flex-1 items-center justify-center pt-0.5 pl-1 lg:pl-1.5">
                  <Stamp
                    kind={day.stamp}
                    size={30}
                    value={formatRb(day.spent)}
                    label={STAMP_WORD[day.stamp]}
                    className="lg:hidden"
                  />
                  <Stamp
                    kind={day.stamp}
                    size={44}
                    word={STAMP_WORD[day.stamp]}
                    value={formatRb(day.spent)}
                    label={STAMP_WORD[day.stamp]}
                    className="hidden lg:block"
                  />
                </div>
              ) : null}

              {isToday ? (
                <div className="mt-auto flex flex-col items-center justify-center pb-0.5 text-center">
                  <span className="text-[9px] leading-tight font-semibold text-violet">
                    jalan
                  </span>
                  <span className="font-stamp text-[12px] leading-none font-bold tabular-nums text-violet lg:text-[13px]">
                    {formatRb(day.spent)}
                  </span>
                </div>
              ) : null}

              {dueBill !== undefined && laptopBillHint ? (
                <>
                  <span className="mt-auto block truncate text-[9px] leading-tight font-semibold text-slate lg:hidden">
                    {dueBill.name}
                  </span>
                  <span className="mt-auto hidden truncate text-[9px] leading-tight font-semibold text-slate lg:block">
                    {laptopBillHint}
                  </span>
                </>
              ) : null}
            </Link>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-[11px] text-mute">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <Stamp kind="hemat" size={16} rotate={0} label="Hemat" />
            <span>Hemat ≤{formatRb(plan.planDaily)}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Stamp kind="pas" size={16} rotate={0} label="Pas" />
            <span>Pas</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Stamp kind="jebol" size={16} rotate={0} label="Jebol" />
            <span>Jebol</span>
          </span>
        </div>
        <span>tagihan tetap tidak dihitung</span>
      </div>
    </section>
  );
}
