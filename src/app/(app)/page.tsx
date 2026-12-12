import Link from "next/link";
import { Suspense } from "react";
import { Coin } from "@/components/brand/coin";
import { Wordmark } from "@/components/brand/wordmark";
import { CategoryCompare } from "@/components/ringkasan/category-compare";
import { DayList } from "@/components/ringkasan/day-list";
import { FixedBills } from "@/components/ringkasan/fixed-bills";
import { shortMonthNameId } from "@/components/ringkasan/format";
import { HeroCard, type StampCounts } from "@/components/ringkasan/hero-card";
import { Missions } from "@/components/ringkasan/missions";
import { MoneyFlow } from "@/components/ringkasan/money-flow";
import {
  LaptopFiguresRow,
  LaptopTitleRow,
  PhoneNavyHeader,
} from "@/components/ringkasan/month-header";
import { ReviewStrip } from "@/components/ringkasan/review-strip";
import { StampCard } from "@/components/ringkasan/stamp-card";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { isValidCalendarDate, isValidMonth, shiftMonth } from "@/lib/dates";
import { reviewWeekStreak } from "@/lib/insights";
import {
  allowancePlan,
  fixedBills,
  flowBreakdown,
  hematRecord,
  monthSummary,
  samePeriodComparison,
  savingsMission,
} from "@/lib/ledger";
import { formatIDR, monthOf, todayJakarta } from "@/lib/money";
import { listAccounts } from "@/lib/services/accounts";
import { loadLedger } from "@/lib/services/ledger-data";
import { getSettings } from "@/lib/services/settings";
import {
  countUnreviewed,
  listTransactions,
  listUnreviewed,
  reviewDatesJakarta,
} from "@/lib/services/transactions";

interface HomePageProps {
  searchParams: Promise<{
    m?: string | string[];
    d?: string | string[];
  }>;
}

async function RingkasanContent({
  searchParams,
}: {
  searchParams: Promise<{
    m?: string | string[];
    d?: string | string[];
  }>;
}) {
  await requireSession();

  const params = await searchParams;
  const today = todayJakarta();
  const currentMonth = monthOf(today);

  const rawMonth = Array.isArray(params.m) ? params.m[0] : params.m;
  const month =
    rawMonth && isValidMonth(rawMonth) ? rawMonth : currentMonth;

  const allAccounts = listAccounts(db);

  if (allAccounts.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <header className="-mx-4 -mt-4 bg-navy px-4 py-4 text-white lg:hidden">
          <Wordmark tone="navy" className="text-[19px]" />
        </header>

        <section className="mx-auto mt-4 w-full max-w-md rounded-2xl border border-rule bg-card p-8 text-center lg:mt-12">
          <Coin
            size={56}
            edge="ink"
            mark="check"
            className="mx-auto"
          />
          <h1 className="mt-4 font-display text-[22px] leading-tight font-extrabold tracking-[-0.02em] text-ink">
            Belum ada akun
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-mute">
            Tambahkan rekening bank, e-wallet, dompet tunai, atau paylater untuk
            mulai mencatat keuanganmu.
          </p>
          <Link
            href="/accounts/new"
            className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-violet px-6 py-2.5 text-sm font-bold text-on-violet transition-colors hover:bg-violet/90"
          >
            Tambah akun dulu
          </Link>
        </section>
      </div>
    );
  }

  const settings = getSettings(db);
  const ledger = loadLedger(db);
  const plan = allowancePlan(
    month,
    today,
    settings,
    ledger.categories,
    ledger.txns,
  );
  const bills = fixedBills(month, today, ledger.categories, ledger.txns);
  const comparison = samePeriodComparison(
    month,
    today,
    ledger.categories,
    ledger.txns,
  );
  const summary = monthSummary(
    month,
    ledger.accounts,
    ledger.categories,
    ledger.txns,
  );
  const record = hematRecord(
    month,
    today,
    settings,
    ledger.categories,
    ledger.txns,
  );
  const unreviewedCount = countUnreviewed(db);
  const unreviewed = unreviewedCount > 0 ? listUnreviewed(db, 3) : [];
  const monthTxns = listTransactions(db, { month });
  const flow = flowBreakdown(plan);
  const harianRows = comparison
    .filter((c) => c.current > 0)
    .map((c) => ({ name: c.name, amount: c.current }));
  const prevShortMonth = shortMonthNameId(shiftMonth(month, -1));
  let transfersTotal = 0;
  for (const txn of monthTxns) {
    if (txn.type === "transfer") {
      transfersTotal += txn.amount;
    }
  }
  const savingsStatus = savingsMission(plan);
  const reviewStreak = reviewWeekStreak(reviewDatesJakarta(db), today);

  let firstTxnDate: string | null = null;
  for (const txn of ledger.txns) {
    if (firstTxnDate === null || txn.occurredOn < firstTxnDate) {
      firstTxnDate = txn.occurredOn;
    }
  }

  const visibleCounts: StampCounts = { hemat: 0, pas: 0, jebol: 0 };
  if (firstTxnDate !== null) {
    for (const day of plan.days) {
      if (
        day.stamp !== null &&
        day.date < today &&
        day.date >= firstTxnDate
      ) {
        visibleCounts[day.stamp] += 1;
      }
    }
  }

  const rawDay = Array.isArray(params.d) ? params.d[0] : params.d;
  let selectedDay: string | null = null;
  if (rawDay && isValidCalendarDate(rawDay) && monthOf(rawDay) === month) {
    selectedDay = rawDay;
  } else if (month === currentMonth) {
    selectedDay = today;
  } else {
    selectedDay = monthTxns[0]?.occurredOn ?? null;
  }

  const selectedDayInfo =
    selectedDay !== null
      ? (plan.days.find((d) => d.date === selectedDay) ?? null)
      : null;

  const selectedDayTxns =
    selectedDay !== null
      ? monthTxns.filter((t) => t.occurredOn === selectedDay)
      : [];

  const fixedCategoryIds = new Set<number>();
  for (const cat of ledger.categories) {
    if (cat.kind === "expense" && cat.isFixed === true) {
      fixedCategoryIds.add(cat.id);
    }
  }

  return (
    <div>
      <PhoneNavyHeader
        month={month}
        base={plan.base}
        netExpenses={summary.netExpenses}
      />

      <LaptopTitleRow
        month={month}
        rightSlot={
          unreviewedCount > 0 ? (
            <ReviewStrip
              count={unreviewedCount}
              items={unreviewed}
              variant="laptop"
            />
          ) : undefined
        }
      />

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-8 xl:grid-cols-[520px_minmax(0,1fr)]">
        {/* Left column on laptop, top section on phone */}
        <div className="flex min-w-0 flex-col gap-5">
          <HeroCard
            plan={plan}
            month={month}
            currentMonth={currentMonth}
            today={today}
            visibleCounts={visibleCounts}
            hasMonthTransactions={monthTxns.length > 0}
          />

          {unreviewedCount > 0 ? (
            <ReviewStrip
              count={unreviewedCount}
              items={unreviewed}
              variant="phone"
            />
          ) : null}

          <LaptopFiguresRow
            base={plan.base}
            netExpenses={summary.netExpenses}
          />

          {summary.adjustments !== 0 ? (
            <p className="rounded-xl bg-sun-tint px-4 py-3 text-[13px] leading-snug text-sun-ink">
              Ada penyesuaian saldo {formatIDR(summary.adjustments)} bulan ini.
              Tidak dihitung sebagai pengeluaran.
            </p>
          ) : null}

          <StampCard
            month={month}
            today={today}
            plan={plan}
            bills={bills}
            selectedDay={selectedDay}
            firstTxnDate={firstTxnDate}
            visibleCounts={visibleCounts}
            record={record}
          />

          <DayList
            selectedDay={selectedDay}
            dayInfo={selectedDayInfo}
            today={today}
            firstTxnDate={firstTxnDate}
            transactions={selectedDayTxns}
            fixedCategoryIds={fixedCategoryIds}
          />
        </div>

        {/* Right column on laptop, lower section on phone */}
        <div className="flex min-w-0 flex-col gap-6">
          <MoneyFlow
            month={month}
            today={today}
            flow={flow}
            harianRows={harianRows}
            fixedBills={bills}
            daysLeft={plan.daysLeft}
            currentDaily={plan.currentDaily}
            prevShortMonth={prevShortMonth}
            comparison={comparison}
            transfersTotal={transfersTotal}
          />

          <CategoryCompare
            month={month}
            today={today}
            items={comparison}
          />

          <FixedBills
            month={month}
            bills={bills}
            fixedTotal={plan.fixedTotal}
          />

          <section
            aria-labelledby="missions-heading"
            className="lg:hidden"
          >
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h2
                id="missions-heading"
                className="font-display text-[22px] leading-tight font-extrabold tracking-[-0.02em] text-ink"
              >
                Misi bulan ini
              </h2>
              <span className="text-xs font-medium text-mute">3 aktif</span>
            </div>
            <Missions
              plan={plan}
              savingsStatus={savingsStatus}
              reviewStreak={reviewStreak}
              tone="paper"
            />
          </section>
        </div>
      </div>
    </div>
  );
}

export default function HomePage({ searchParams }: HomePageProps) {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-mute">
          Memuat ringkasan...
        </div>
      }
    >
      <RingkasanContent searchParams={searchParams} />
    </Suspense>
  );
}
