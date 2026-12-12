import { Suspense } from "react";
import {
  AccountsSection,
  type AccountRowItem,
} from "@/components/kekayaan/accounts-section";
import { formatFullShortDateId } from "@/components/kekayaan/format";
import { HistoryChart } from "@/components/kekayaan/history-chart";
import { InvestmentsCard } from "@/components/kekayaan/investments-card";
import { LevelCard } from "@/components/kekayaan/level-card";
import {
  CompositionSplit,
  TotalCard,
} from "@/components/kekayaan/total-split";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { netWorthHistory } from "@/lib/insights";
import {
  balances,
  investmentAllocation,
  investmentValue,
  netWorth,
  wealthGoal,
} from "@/lib/ledger";
import { monthOf, todayJakarta } from "@/lib/money";
import { listAccounts } from "@/lib/services/accounts";
import { loadLedger } from "@/lib/services/ledger-data";

async function NetWorthContent() {
  await requireSession();

  const today = todayJakarta();
  const currentMonth = monthOf(today);

  const allAccounts = listAccounts(db);
  const ledger = loadLedger(db);

  const summary = netWorth(
    ledger.accounts,
    ledger.txns,
    ledger.valuations,
    today,
  );
  const currentBalances = balances(ledger.accounts, ledger.txns, today);
  const allocation = investmentAllocation(
    ledger.accounts,
    ledger.valuations,
    today,
  );

  let likuid = 0;
  let utang = 0;
  for (const account of ledger.accounts) {
    if (account.kind === "investment") {
      continue;
    }
    const bal = currentBalances.get(account.id) ?? 0;
    if (account.kind === "liability") {
      utang += bal;
    } else {
      likuid += bal;
    }
  }
  const investasi = summary.investments;

  const rawHistory = netWorthHistory(
    currentMonth,
    12,
    ledger.accounts,
    ledger.txns,
    ledger.valuations,
  );

  let earliestDate: string | null = null;
  for (const account of ledger.accounts) {
    if (earliestDate === null || account.openingDate < earliestDate) {
      earliestDate = account.openingDate;
    }
  }
  for (const txn of ledger.txns) {
    if (earliestDate === null || txn.occurredOn < earliestDate) {
      earliestDate = txn.occurredOn;
    }
  }
  for (const val of ledger.valuations) {
    if (earliestDate === null || val.valuedOn < earliestDate) {
      earliestDate = val.valuedOn;
    }
  }

  const earliestMonth = earliestDate !== null ? monthOf(earliestDate) : null;
  const history = (
    earliestMonth !== null
      ? rawHistory.filter((point) => point.month >= earliestMonth)
      : []
  ).map((point) =>
    point.month === currentMonth
      ? {
          month: point.month,
          liquid: summary.liquid,
          investments: summary.investments,
          total: summary.total,
        }
      : point,
  );

  const goal = wealthGoal(
    summary.total,
    history.map((h) => ({ month: h.month, value: h.total })),
    currentMonth,
  );

  const ledgerAccountMap = new Map(ledger.accounts.map((a) => [a.id, a]));

  const activeInvestmentAccounts = allAccounts.filter(
    (a) => a.kind === "investment" && a.active,
  );

  let oldestSnapshotAccountId: number | null = null;
  let oldestSnapshotDate: string | null = null;
  for (const acc of activeInvestmentAccounts) {
    const snapDate = allocation.accountSnapshotDates.get(acc.id) ?? null;
    if (snapDate === null) {
      oldestSnapshotAccountId = acc.id;
      break;
    }
    if (oldestSnapshotDate === null || snapDate < oldestSnapshotDate) {
      oldestSnapshotDate = snapDate;
      oldestSnapshotAccountId = acc.id;
    }
  }

  const accountRows: AccountRowItem[] = allAccounts
    .filter((a) => a.active)
    .map((acc) => {
      const ledgerAcc = ledgerAccountMap.get(acc.id);
      const balance =
        acc.kind === "investment"
          ? ledgerAcc
            ? investmentValue(ledgerAcc, ledger.txns, ledger.valuations, today)
            : acc.openingBalance
          : (currentBalances.get(acc.id) ?? 0);
      return {
        id: acc.id,
        name: acc.name,
        kind: acc.kind,
        balance,
      };
    });

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-display text-[28px] leading-tight font-extrabold tracking-[-0.02em] text-ink lg:text-[32px]">
          Kekayaan bersih
        </h1>
        <p className="text-xs font-medium tabular-nums text-mute lg:text-[13px]">
          per {formatFullShortDateId(today)}
        </p>
      </header>

      {/* Row 1: Total + Split (left) and Level card (right) on laptop; Total -> Level -> Komposisi on phone */}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,11fr)_minmax(0,13fr)] lg:grid-rows-[auto_auto] lg:items-start lg:gap-x-6 lg:gap-y-4">
        <TotalCard
          total={summary.total}
          className="order-1 lg:col-start-1 lg:row-start-1"
        />
        <LevelCard
          value={summary.total}
          goal={goal}
          className="order-2 lg:col-start-2 lg:row-start-1 lg:row-span-2"
        />
        <CompositionSplit
          utang={utang}
          likuid={likuid}
          investasi={investasi}
          className="order-3 lg:col-start-1 lg:row-start-2"
        />
      </div>

      {/* Row 2: Riwayat (~60%) and Investasi (~40%) */}
      <div
        className={
          activeInvestmentAccounts.length > 0
            ? "flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start lg:gap-6"
            : "flex flex-col gap-6"
        }
      >
        <HistoryChart
          history={history}
          milestones={goal.milestones}
          currentMonth={currentMonth}
        />
        {activeInvestmentAccounts.length > 0 ? (
          <InvestmentsCard
            accounts={activeInvestmentAccounts.map((a) => ({
              id: a.id,
              name: a.name,
            }))}
            totalValue={summary.investments}
            investedCost={summary.investedCost}
            allocation={allocation}
            oldestSnapshotAccountId={oldestSnapshotAccountId}
            today={today}
          />
        ) : null}
      </div>

      {/* Row 3: Akun full row on laptop (two columns of rows inside) */}
      <AccountsSection
        accounts={accountRows}
        netLiquid={likuid + utang}
      />
    </div>
  );
}

export default function NetWorthPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-mute">
          Memuat kekayaan bersih...
        </div>
      }
    >
      <NetWorthContent />
    </Suspense>
  );
}
