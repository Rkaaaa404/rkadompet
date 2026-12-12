import Link from "next/link";
import { Suspense } from "react";
import { shortMonthNameId } from "@/components/ringkasan/format";
import { Findings } from "@/components/wawasan/findings";
import { formatDayRange } from "@/components/wawasan/format";
import { WawasanHeader } from "@/components/wawasan/header";
import { PalingBerubah } from "@/components/wawasan/paling-berubah";
import { PolaMingguan } from "@/components/wawasan/pola-mingguan";
import { Rapor } from "@/components/wawasan/rapor";
import { Recehan } from "@/components/wawasan/recehan";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { isValidMonth, shiftMonth } from "@/lib/dates";
import {
  expenseCountInRange,
  leaks,
  monthRapor,
  samePeriodGroups,
  weekdayPattern,
} from "@/lib/insights";
import {
  allowancePlan,
  lastDayOfMonth,
  samePeriodComparison,
} from "@/lib/ledger";
import { monthOf, todayJakarta } from "@/lib/money";
import { loadLedger } from "@/lib/services/ledger-data";
import { getSettings } from "@/lib/services/settings";

interface InsightsSearchParams {
  m?: string | string[];
  lihat?: string | string[];
}

interface InsightsPageProps {
  searchParams: Promise<InsightsSearchParams>;
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function InsightsContent({
  searchParams,
}: {
  searchParams: Promise<InsightsSearchParams>;
}) {
  await requireSession();

  const params = await searchParams;
  const today = todayJakarta();
  const currentMonth = monthOf(today);

  const rawMonth = first(params.m);
  const month =
    rawMonth && isValidMonth(rawMonth) ? rawMonth : currentMonth;
  const lihat = first(params.lihat) === "kelompok" ? "kelompok" : "kategori";

  // A past month is read as fully completed; a future month has no data, so
  // it is read from today and stays empty.
  const asOf = month >= currentMonth ? today : `${shiftMonth(month, 1)}-01`;

  const settings = getSettings(db);
  const ledger = loadLedger(db);

  if (ledger.txns.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <WawasanHeader month={month} lihat={lihat} />
        <section className="mx-auto w-full max-w-md rounded-2xl border border-rule bg-card p-8 text-center lg:mt-8">
          <h2 className="font-display text-[22px] leading-tight font-extrabold tracking-[-0.02em] text-ink">
            Belum ada catatan
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-mute">
            Catat beberapa transaksi dulu. Setelah itu rapor bulanan, pola
            mingguan, dan recehan yang numpuk muncul di sini.
          </p>
          <Link
            href="/transactions/new"
            className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-violet px-6 py-2.5 text-sm font-bold text-on-violet transition-colors hover:bg-violet/90"
          >
            Catat transaksi
          </Link>
        </section>
      </div>
    );
  }

  const cutoff =
    month === currentMonth
      ? Number(today.slice(8, 10))
      : Number(lastDayOfMonth(month).slice(8, 10));
  const prevMonth = shiftMonth(month, -1);
  const prevCutoff = Math.min(
    cutoff,
    Number(lastDayOfMonth(prevMonth).slice(8, 10)),
  );
  const periodLabel = formatDayRange(prevCutoff, shortMonthNameId(prevMonth));

  const rapor = monthRapor(
    month,
    6,
    asOf,
    settings,
    ledger.categories,
    ledger.txns,
  );
  const pattern = weekdayPattern(asOf, ledger.categories, ledger.txns);
  const comparison = samePeriodComparison(
    month,
    asOf,
    ledger.categories,
    ledger.txns,
  );
  const groups = samePeriodGroups(
    month,
    asOf,
    ledger.categories,
    ledger.txns,
  );
  const plan = allowancePlan(
    month,
    asOf,
    settings,
    ledger.categories,
    ledger.txns,
  );
  const leakResult = leaks(month, ledger.categories, ledger.txns);

  const countByCategory = new Map<number, number>();
  for (const item of comparison) {
    countByCategory.set(
      item.categoryId,
      expenseCountInRange(month, asOf, item.categoryId, ledger.txns),
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <WawasanHeader month={month} lihat={lihat} />

      <Findings
        pattern={pattern}
        comparison={comparison}
        countByCategory={countByCategory}
        periodLabel={periodLabel}
        rapor={rapor}
        savingsFloor={settings.savingsFloor}
        shortMonth={shortMonthNameId(month)}
      />

      <div className="flex flex-col gap-9 lg:grid lg:grid-cols-2 lg:items-stretch lg:gap-6">
        <Rapor rapor={rapor} savingsFloor={settings.savingsFloor} />
        <PalingBerubah
          month={month}
          lihat={lihat}
          comparison={comparison}
          groups={groups}
          periodLabel={periodLabel}
        />
        <PolaMingguan pattern={pattern} planDaily={plan.planDaily} />
        <Recehan leaks={leakResult} />
      </div>
    </div>
  );
}

export default function InsightsPage({ searchParams }: InsightsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-mute">
          Memuat wawasan...
        </div>
      }
    >
      <InsightsContent searchParams={searchParams} />
    </Suspense>
  );
}
