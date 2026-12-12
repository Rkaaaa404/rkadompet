import { Stamp, STAMP_WORD } from "@/components/stamp";
import { lastDayOfMonth, type AllowancePlan } from "@/lib/ledger";
import { formatIDR, formatRb } from "@/lib/money";
import { dayNumberOf, monthNameId, shortMonthNameId } from "./format";

export interface StampCounts {
  hemat: number;
  pas: number;
  jebol: number;
}

export interface HeroCardProps {
  plan: AllowancePlan;
  month: string;
  currentMonth: string;
  today: string;
  visibleCounts: StampCounts;
  hasMonthTransactions: boolean;
}

export function HeroCard({
  plan,
  month,
  currentMonth,
  today,
  visibleCounts,
  hasMonthTransactions,
}: HeroCardProps) {
  const isCurrent = month === currentMonth;
  const isPast = month < currentMonth;
  const monthName = monthNameId(month);
  const shortMonth = shortMonthNameId(month);
  const lastDay = dayNumberOf(lastDayOfMonth(month));
  const stampedTotal =
    visibleCounts.hemat + visibleCounts.pas + visibleCounts.jebol;

  const baseCardClass =
    "relative z-10 -mt-7 rounded-2xl bg-sun p-5 text-on-sun shadow-[0_2px_0_rgba(31,42,92,0.12)] lg:mt-0";

  // Future month
  if (!isCurrent && !isPast) {
    return (
      <section aria-label={`Rencana ${monthName}`} className={baseCardClass}>
        <p className="text-[13px] font-bold text-on-sun">Rencana {monthName}</p>
        <p className="mt-1.5 flex items-baseline gap-1.5">
          <span className="font-display text-[44px] leading-none font-black tracking-[-0.03em] tabular-nums text-on-sun lg:text-[52px]">
            Rp {formatRb(plan.planDaily)}
          </span>
          <span className="font-display text-[15px] font-bold text-on-sun/75">
            /hari
          </span>
        </p>
        <p className="mt-2.5 text-[13px] leading-snug text-on-sun/85">
          {plan.savingsFloor > 0
            ? `Dari uang bulan ini ${formatRb(plan.base)}. Tagihan tetap dan ${formatRb(plan.savingsFloor)} buat nabung sudah dipotong.`
            : `Dari uang bulan ini ${formatRb(plan.base)}. Tagihan tetap sudah dipotong.`}
        </p>
      </section>
    );
  }

  // Past month
  if (isPast) {
    if (!hasMonthTransactions) {
      return (
        <section aria-label={`Rapor ${monthName}`} className={baseCardClass}>
          <p className="text-[13px] font-bold text-on-sun">Rapor {monthName}</p>
          <p className="mt-2 font-display text-[30px] leading-tight font-black tracking-[-0.02em] text-on-sun lg:text-[36px]">
            Belum ada catatan
          </p>
          <p className="mt-1.5 text-[13px] leading-snug text-on-sun/85">
            Tidak ada transaksi yang tercatat di bulan {monthName} {month.slice(0, 4)}.
          </p>
        </section>
      );
    }

    const isOver = plan.remaining < 0;
    return (
      <section aria-label={`Rapor ${monthName}`} className={baseCardClass}>
        <p className="text-[13px] font-bold text-on-sun">Rapor {monthName}</p>
        <p
          className={`mt-1.5 font-display text-[36px] leading-tight font-black tracking-[-0.03em] tabular-nums lg:text-[44px] ${
            isOver ? "text-[#B8311D]" : "text-on-sun"
          }`}
        >
          {isOver
            ? `lebih ${formatIDR(-plan.remaining)}`
            : `sisa ${formatIDR(plan.remaining)}`}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Stamp
              kind="hemat"
              size={38}
              value={String(visibleCounts.hemat)}
              label={`${visibleCounts.hemat} hari hemat`}
              className="[--color-hemat:#1E9E68] [--color-hemat-ink:#13784D]"
            />
            <span className="text-xs font-bold text-on-sun/85">Hemat</span>
          </div>
          <div className="flex items-center gap-2">
            <Stamp
              kind="pas"
              size={38}
              value={String(visibleCounts.pas)}
              label={`${visibleCounts.pas} hari pas`}
              className="[--color-pas:#E39A0B] [--color-pas-ink:#8F5B00]"
            />
            <span className="text-xs font-bold text-on-sun/85">Pas</span>
          </div>
          <div className="flex items-center gap-2">
            <Stamp
              kind="jebol"
              size={38}
              value={String(visibleCounts.jebol)}
              label={`${visibleCounts.jebol} hari jebol`}
              className="[--color-jebol:#E2462B] [--color-jebol-ink:#B8311D]"
            />
            <span className="text-xs font-bold text-on-sun/85">Jebol</span>
          </div>
        </div>
      </section>
    );
  }

  // Current month, over budget (remaining < 0)
  if (plan.remaining < 0) {
    const todayDay = dayNumberOf(today);
    const holdUntil =
      todayDay < 25 ? `25 ${shortMonth}` : `${lastDay} ${shortMonth}`;

    return (
      <section aria-label="Jatah bulan ini sudah habis" className={baseCardClass}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-on-sun">
              Jatah bulan ini sudah habis
            </p>
            <p className="mt-1.5 font-display text-[34px] leading-tight font-black tracking-[-0.03em] tabular-nums text-[#B8311D] lg:text-[42px]">
              lebih {formatIDR(-plan.remaining)}
            </p>
          </div>
          <Stamp
            kind="jebol"
            word={STAMP_WORD.jebol}
            size={52}
            label="Cap jebol"
            className="[--color-jebol:#E2462B] [--color-jebol-ink:#B8311D]"
          />
        </div>
        <p className="mt-2.5 text-[13px] leading-snug text-on-sun/85">
          Kurangi dulu jajan sampai {holdUntil} biar yang disisihkan aman.
        </p>
      </section>
    );
  }

  // Current month, remaining >= 0
  const displayDaily = plan.currentDaily ?? plan.remaining;
  const currentRb = Math.trunc(displayDaily / 1_000);
  const planRb = Math.trunc(plan.planDaily / 1_000);

  let chipText: string;
  let chipColor: string;
  let chipNote: string | null = null;

  if (stampedTotal === 0) {
    chipText = `rencana ${formatRb(plan.planDaily)}`;
    chipColor = "text-pas-ink";
    chipNote = "belum ada hari yang dicap bulan ini";
  } else if (currentRb > planRb) {
    chipText = `naik dari ${formatRb(plan.planDaily)}`;
    chipColor = "text-hemat-ink";
    chipNote = `${visibleCounts.hemat} hari hemat, sisa jatahnya numpuk`;
  } else if (currentRb < planRb) {
    chipText = `turun dari ${formatRb(plan.planDaily)}`;
    chipColor = "text-jebol-ink";
    chipNote = `${visibleCounts.jebol} hari jebol, jatahnya menyusut`;
  } else {
    chipText = "pas sesuai rencana";
    chipColor = "text-pas-ink";
  }

  const periodText =
    plan.daysLeft === 0
      ? `hari terakhir bulan ini.`
      : `sampai ${lastDay} ${shortMonth}.`;

  const deductionText =
    plan.savingsFloor > 0
      ? `Tagihan tetap dan ${formatRb(plan.savingsFloor)} buat nabung sudah dipotong.`
      : `Tagihan tetap sudah dipotong.`;

  return (
    <section aria-label="Jatah harianmu sekarang" className={baseCardClass}>
      <p className="text-[13px] font-bold text-on-sun">Jatah harianmu sekarang</p>
      <p className="mt-1.5 flex items-baseline gap-1.5">
        <span className="font-display text-[44px] leading-none font-black tracking-[-0.03em] tabular-nums text-on-sun lg:text-[52px]">
          Rp {formatRb(displayDaily)}
        </span>
        <span className="font-display text-[15px] font-bold text-on-sun/75">
          /hari
        </span>
      </p>
      <p className="mt-2.5 text-[13px] leading-snug text-on-sun/85">
        {periodText} {deductionText}
      </p>

      <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
        <span
          className={`inline-flex items-center rounded-full bg-card px-3 py-1 text-xs font-extrabold ${chipColor}`}
        >
          {chipText}
        </span>
        {chipNote ? (
          <span className="text-[13px] font-medium text-on-sun/85">
            {chipNote}
          </span>
        ) : null}
      </div>
    </section>
  );
}
