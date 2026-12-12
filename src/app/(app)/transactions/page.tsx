import Link from "next/link";
import { Suspense } from "react";
import { Coin } from "@/components/brand/coin";
import { DayGroup } from "@/components/transaksi/day-group";
import { FilterChips } from "@/components/transaksi/filter-chips";
import { MonthSummaryCard } from "@/components/transaksi/month-summary-card";
import { TransaksiMonthSwitcher } from "@/components/transaksi/month-switcher";
import { TransaksiReviewStrip } from "@/components/transaksi/review-strip";
import { WeekStrip } from "@/components/transaksi/week-strip";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { formatMonthId, isValidMonth } from "@/lib/dates";
import { allowancePlan, type AllowanceDay } from "@/lib/ledger";
import { monthOf, todayJakarta } from "@/lib/money";
import { listAccounts } from "@/lib/services/accounts";
import { loadLedger } from "@/lib/services/ledger-data";
import { getSettings } from "@/lib/services/settings";
import {
  countUnreviewed,
  listTransactions,
  type TransactionListItem,
} from "@/lib/services/transactions";
import {
  buildReviewDots,
  buildTransactionsHref,
  filterTransactions,
  parseTransactionFilter,
  summarizeMonthTransactions,
} from "@/lib/transaction-filters";

interface TransactionsPageProps {
  searchParams: Promise<{
    m?: string | string[];
    account?: string | string[];
    f?: string | string[];
  }>;
}

async function TransactionsContent({
  searchParams,
}: {
  searchParams: Promise<{
    m?: string | string[];
    account?: string | string[];
    f?: string | string[];
  }>;
}) {
  await requireSession();

  const params = await searchParams;
  const today = todayJakarta();
  const currentMonth = monthOf(today);

  const rawMonth = Array.isArray(params.m) ? params.m[0] : params.m;
  const month =
    rawMonth && isValidMonth(rawMonth) ? rawMonth : currentMonth;

  const rawAccount = Array.isArray(params.account)
    ? params.account[0]
    : params.account;
  const parsedAccountId = rawAccount ? Number(rawAccount) : undefined;
  const accountId =
    parsedAccountId && Number.isInteger(parsedAccountId) && parsedAccountId > 0
      ? parsedAccountId
      : undefined;

  const filter = parseTransactionFilter(params.f);

  const allAccounts = listAccounts(db);
  const allMonthItems = listTransactions(db, { month });
  const accountScopedItems =
    accountId !== undefined
      ? listTransactions(db, { month, accountId })
      : allMonthItems;

  const settings = getSettings(db);
  const ledger = loadLedger(db);
  const plan = allowancePlan(
    month,
    today,
    settings,
    ledger.categories,
    ledger.txns,
  );

  const fixedCategoryIds = new Set<number>();
  for (const cat of ledger.categories) {
    if (cat.kind === "expense" && cat.isFixed === true) {
      fixedCategoryIds.add(cat.id);
    }
  }

  let firstTxnDate: string | null = null;
  for (const txn of ledger.txns) {
    if (firstTxnDate === null || txn.occurredOn < firstTxnDate) {
      firstTxnDate = txn.occurredOn;
    }
  }

  const unreviewedCount = countUnreviewed(db);
  const recentTxns =
    unreviewedCount > 0 ? listTransactions(db, { limit: 100 }) : [];
  const reviewDots =
    unreviewedCount > 0
      ? buildReviewDots(recentTxns, today, unreviewedCount)
      : [];

  const filteredItems = filterTransactions(
    accountScopedItems,
    filter,
    fixedCategoryIds,
  );

  const grouped = new Map<string, TransactionListItem[]>();
  for (const item of filteredItems) {
    const list = grouped.get(item.occurredOn);
    if (list) {
      list.push(item);
    } else {
      grouped.set(item.occurredOn, [item]);
    }
  }

  const dayByDate = new Map<string, AllowanceDay>();
  for (const day of plan.days) {
    dayByDate.set(day.date, day);
  }

  const monthSummary = summarizeMonthTransactions(
    allMonthItems,
    fixedCategoryIds,
  );

  const showReviewStrip = unreviewedCount > 0;
  const showWeekStrip = month === currentMonth;
  const hasPhoneTopWidgets = showReviewStrip || showWeekStrip;

  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <header className="flex items-center justify-between gap-2 lg:justify-start lg:gap-4">
        <h1 className="font-display text-[28px] leading-tight font-extrabold tracking-[-0.02em] text-ink lg:text-[32px]">
          Transaksi
        </h1>
        <TransaksiMonthSwitcher
          month={month}
          filter={filter}
          accountId={accountId}
        />
      </header>

      <FilterChips
        month={month}
        activeFilter={filter}
        accountId={accountId}
        accounts={allAccounts.map((a) => ({ id: a.id, name: a.name }))}
      />

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start lg:gap-8">
        <aside
          className={`${
            hasPhoneTopWidgets ? "flex" : "hidden lg:flex"
          } min-w-0 flex-col gap-4 lg:sticky lg:top-8 lg:order-2`}
        >
          {showReviewStrip ? (
            <TransaksiReviewStrip count={unreviewedCount} dots={reviewDots} />
          ) : null}

          {showWeekStrip ? (
            <WeekStrip
              month={month}
              today={today}
              days={plan.days}
              firstTxnDate={firstTxnDate}
            />
          ) : null}

          <MonthSummaryCard month={month} summary={monthSummary} />
        </aside>

        <div className="flex min-w-0 flex-col gap-5 lg:order-1">
          {allMonthItems.length === 0 ? (
            <div className="rounded-2xl border border-rule bg-card p-8 text-center">
              <Coin
                size={52}
                edge="ink"
                mark="check"
                className="mx-auto"
              />
              <p className="mt-4 text-sm text-mute">
                Belum ada transaksi di {formatMonthId(month)}.
              </p>
              <Link
                href="/transactions/new"
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-violet px-6 py-2.5 text-sm font-bold text-on-violet transition-colors hover:bg-violet/90"
              >
                Catat transaksi
              </Link>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-rule bg-card p-8 text-center">
              <p className="text-sm text-mute">
                Tidak ada transaksi untuk filter ini.
              </p>
              <Link
                href={buildTransactionsHref({
                  month,
                  filter: "all",
                  accountId:
                    accountScopedItems.length > 0 ? accountId : undefined,
                })}
                className="mt-4 inline-flex min-h-10 items-center justify-center rounded-full border border-ink bg-ink px-5 text-xs font-bold text-paper transition-colors hover:bg-ink/90"
              >
                Semua
              </Link>
            </div>
          ) : (
            Array.from(grouped.entries()).map(([date, dayItems]) => (
              <DayGroup
                key={date}
                date={date}
                today={today}
                dayInfo={dayByDate.get(date) ?? null}
                firstTxnDate={firstTxnDate}
                transactions={dayItems}
                fixedCategoryIds={fixedCategoryIds}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default function TransactionsPage({
  searchParams,
}: TransactionsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-mute">
          Memuat transaksi...
        </div>
      }
    >
      <TransactionsContent searchParams={searchParams} />
    </Suspense>
  );
}
