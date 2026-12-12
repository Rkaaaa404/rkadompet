import { shiftMonth } from "./dates";
import { monthOf } from "./money";

export type AccountKind =
  | "bank"
  | "ewallet"
  | "cash"
  | "liability"
  | "investment";
export type AssetClass =
  | "saham_us"
  | "saham_id"
  | "kripto"
  | "emas"
  | "lainnya";
export type CategoryKind = "expense" | "income";
export type CategoryGroup = "needs" | "wants";
export type TxnType =
  | "income"
  | "expense"
  | "transfer"
  | "refund"
  | "adjustment";
export type DeviceStatus = "in_use" | "stored" | "lent" | "lost" | "sold";

export const ASSET_CLASSES: readonly AssetClass[] = [
  "saham_us",
  "saham_id",
  "kripto",
  "emas",
  "lainnya",
];

export const ASSET_CLASS_LABELS: Readonly<Record<AssetClass, string>> = {
  saham_us: "Saham US",
  saham_id: "Saham Indonesia",
  kripto: "Kripto",
  emas: "Emas",
  lainnya: "Lainnya",
};

export interface LedgerAccount {
  id: number;
  kind: AccountKind;
  openingBalance: number;
  openingDate: string;
  active: boolean;
}

export interface LedgerCategory {
  id: number;
  name: string;
  kind: CategoryKind;
  group: CategoryGroup | null;
  isFixed?: boolean;
  dueDay?: number | null;
  archived?: boolean;
}

export interface LedgerTxn {
  id: number;
  occurredOn: string;
  type: TxnType;
  amount: number;
  accountId: number;
  toAccountId: number | null;
  categoryId: number | null;
  parentId: number | null;
}

export interface LedgerDevice {
  estimatedValue: number | null;
  status: DeviceStatus;
}

export interface LedgerValuation {
  accountId: number;
  valuedOn: string;
  assetClass: AssetClass;
  value: number;
}

export interface CategorySpend {
  categoryId: number;
  name: string;
  group: CategoryGroup;
  spent: number;
}

export interface MonthSummary {
  month: string;
  income: number;
  expenses: number;
  refunds: number;
  netExpenses: number;
  net: number;
  savingsRate: number | null;
  adjustments: number;
  byCategory: CategorySpend[];
  byGroup: {
    needs: number;
    wants: number;
  };
  endBalances: Map<number, number>;
  liquidNetWorth: number;
}

export interface NetWorthSummary {
  liquid: number;
  investments: number;
  investedCost: number;
  total: number;
}

export interface AssetClassAllocation {
  assetClass: AssetClass;
  value: number;
  share: number;
}

export interface InvestmentAllocationSummary {
  total: number;
  latestSnapshotDate: string | null;
  accountSnapshotDates: Map<number, string>;
  byClass: AssetClassAllocation[];
}

export function lastDayOfMonth(month: string): string {
  const year = Number(month.slice(0, 4));
  const monthNum = Number(month.slice(5, 7));
  const lastDay = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();
  return `${month}-${String(lastDay).padStart(2, "0")}`;
}

export function balanceOf(
  account: LedgerAccount,
  txns: readonly LedgerTxn[],
  asOf?: string,
): number {
  let balance = account.openingBalance;

  for (const txn of txns) {
    if (asOf !== undefined && txn.occurredOn > asOf) {
      continue;
    }
    if (txn.occurredOn < account.openingDate) {
      continue;
    }

    switch (txn.type) {
      case "income":
      case "refund":
        if (txn.accountId === account.id) {
          balance += txn.amount;
        }
        break;
      case "expense":
        if (txn.accountId === account.id) {
          balance -= txn.amount;
        }
        break;
      case "adjustment":
        if (txn.accountId === account.id) {
          balance += txn.amount;
        }
        break;
      case "transfer":
        if (txn.accountId === account.id) {
          balance -= txn.amount;
        }
        if (txn.toAccountId === account.id) {
          balance += txn.amount;
        }
        break;
    }
  }

  return balance;
}

export function balances(
  accounts: readonly LedgerAccount[],
  txns: readonly LedgerTxn[],
  asOf?: string,
): Map<number, number> {
  const result = new Map<number, number>();
  for (const account of accounts) {
    result.set(account.id, balanceOf(account, txns, asOf));
  }
  return result;
}

export function investedCost(
  account: LedgerAccount,
  txns: readonly LedgerTxn[],
  asOf?: string,
): number {
  return balanceOf(account, txns, asOf);
}

export function latestSnapshotDateForAccount(
  account: LedgerAccount,
  valuations: readonly LedgerValuation[],
  asOf?: string,
): string | null {
  let latest: string | null = null;
  for (const val of valuations) {
    if (val.accountId !== account.id) {
      continue;
    }
    if (val.valuedOn < account.openingDate) {
      continue;
    }
    if (asOf !== undefined && val.valuedOn > asOf) {
      continue;
    }
    if (latest === null || val.valuedOn > latest) {
      latest = val.valuedOn;
    }
  }
  return latest;
}

export function investmentValue(
  account: LedgerAccount,
  txns: readonly LedgerTxn[],
  valuations: readonly LedgerValuation[],
  asOf?: string,
): number {
  const latestDate = latestSnapshotDateForAccount(account, valuations, asOf);
  if (latestDate === null) {
    return investedCost(account, txns, asOf);
  }

  let snapshotTotal = 0;
  for (const val of valuations) {
    if (val.accountId === account.id && val.valuedOn === latestDate) {
      snapshotTotal += val.value;
    }
  }

  let postFlow = 0;
  for (const txn of txns) {
    if (txn.type !== "transfer") {
      continue;
    }
    if (txn.occurredOn <= latestDate) {
      continue;
    }
    if (asOf !== undefined && txn.occurredOn > asOf) {
      continue;
    }
    if (txn.toAccountId === account.id) {
      postFlow += txn.amount;
    }
    if (txn.accountId === account.id) {
      postFlow -= txn.amount;
    }
  }

  return snapshotTotal + postFlow;
}

export function investmentAllocation(
  accounts: readonly LedgerAccount[],
  valuations: readonly LedgerValuation[],
  asOf?: string,
): InvestmentAllocationSummary {
  const totalsByClass = new Map<AssetClass, number>();
  const accountSnapshotDates = new Map<number, string>();
  let latestSnapshotDate: string | null = null;

  for (const account of accounts) {
    if (!account.active || account.kind !== "investment") {
      continue;
    }
    const snapDate = latestSnapshotDateForAccount(account, valuations, asOf);
    if (snapDate === null) {
      continue;
    }
    accountSnapshotDates.set(account.id, snapDate);
    if (latestSnapshotDate === null || snapDate > latestSnapshotDate) {
      latestSnapshotDate = snapDate;
    }
    for (const val of valuations) {
      if (val.accountId === account.id && val.valuedOn === snapDate) {
        totalsByClass.set(
          val.assetClass,
          (totalsByClass.get(val.assetClass) ?? 0) + val.value,
        );
      }
    }
  }

  let total = 0;
  for (const value of totalsByClass.values()) {
    total += value;
  }

  const byClass: AssetClassAllocation[] = [];
  for (const assetClass of ASSET_CLASSES) {
    const value = totalsByClass.get(assetClass) ?? 0;
    if (value > 0) {
      byClass.push({
        assetClass,
        value,
        share: total > 0 ? value / total : 0,
      });
    }
  }
  byClass.sort(
    (a, b) =>
      b.value - a.value ||
      ASSET_CLASSES.indexOf(a.assetClass) - ASSET_CLASSES.indexOf(b.assetClass),
  );

  return {
    total,
    latestSnapshotDate,
    accountSnapshotDates,
    byClass,
  };
}

export function monthSummary(
  month: string,
  accounts: readonly LedgerAccount[],
  categories: readonly LedgerCategory[],
  txns: readonly LedgerTxn[],
): MonthSummary {
  let income = 0;
  let expenses = 0;
  let refunds = 0;
  let adjustments = 0;

  const categoryNet = new Map<number, number>();

  for (const txn of txns) {
    if (!txn.occurredOn.startsWith(month)) {
      continue;
    }

    switch (txn.type) {
      case "income":
        income += txn.amount;
        break;
      case "expense":
        expenses += txn.amount;
        if (txn.categoryId !== null) {
          categoryNet.set(
            txn.categoryId,
            (categoryNet.get(txn.categoryId) ?? 0) + txn.amount,
          );
        }
        break;
      case "refund":
        refunds += txn.amount;
        if (txn.categoryId !== null) {
          categoryNet.set(
            txn.categoryId,
            (categoryNet.get(txn.categoryId) ?? 0) - txn.amount,
          );
        }
        break;
      case "adjustment":
        adjustments += txn.amount;
        break;
      case "transfer":
        break;
    }
  }

  const netExpenses = expenses - refunds;
  const net = income - netExpenses;
  const savingsRate = income > 0 ? net / income : null;

  const byCategory: CategorySpend[] = [];
  for (const cat of categories) {
    if (cat.kind !== "expense" || cat.group === null) {
      continue;
    }
    const spent = categoryNet.get(cat.id) ?? 0;
    if (spent !== 0) {
      byCategory.push({
        categoryId: cat.id,
        name: cat.name,
        group: cat.group,
        spent,
      });
    }
  }
  byCategory.sort((a, b) => b.spent - a.spent || a.categoryId - b.categoryId);

  const byGroup = { needs: 0, wants: 0 };
  for (const item of byCategory) {
    byGroup[item.group] += item.spent;
  }

  const endBalances = balances(accounts, txns, lastDayOfMonth(month));
  let liquidNetWorth = 0;
  for (const account of accounts) {
    if (account.kind !== "investment") {
      liquidNetWorth += endBalances.get(account.id) ?? 0;
    }
  }

  return {
    month,
    income,
    expenses,
    refunds,
    netExpenses,
    net,
    savingsRate,
    adjustments,
    byCategory,
    byGroup,
    endBalances,
    liquidNetWorth,
  };
}

export function netWorth(
  accounts: readonly LedgerAccount[],
  txns: readonly LedgerTxn[],
  valuations: readonly LedgerValuation[] = [],
  asOf?: string,
): NetWorthSummary {
  const accountBalances = balances(accounts, txns, asOf);
  let liquid = 0;
  let investments = 0;
  let totalInvestedCost = 0;

  for (const account of accounts) {
    if (account.kind === "investment") {
      investments += investmentValue(account, txns, valuations, asOf);
      totalInvestedCost += investedCost(account, txns, asOf);
    } else {
      liquid += accountBalances.get(account.id) ?? 0;
    }
  }

  return {
    liquid,
    investments,
    investedCost: totalInvestedCost,
    total: liquid + investments,
  };
}

export interface AllowanceSettings {
  monthlyAllowance: number;
  savingsFloor: number;
  allowanceCategoryId: number | null;
}

export type DayStamp = "hemat" | "pas" | "jebol";

export interface FixedBill {
  categoryId: number;
  name: string;
  dueDay: number | null;
  paid: number;
  paidOn: string | null;
  expected: number;
  estimated: boolean;
  status: "paid" | "due" | "overdue";
}

export interface AllowanceDay {
  date: string;
  spent: number;
  stamp: DayStamp | null;
}

export interface AllowancePlan {
  month: string;
  base: number;
  fixedPaid: number;
  fixedDue: number;
  fixedTotal: number;
  savingsFloor: number;
  planDaily: number;
  flexibleSpent: number;
  remaining: number;
  daysLeft: number;
  currentDaily: number | null;
  days: AllowanceDay[];
  counts: {
    hemat: number;
    pas: number;
    jebol: number;
  };
  hematStreak: number;
}

export interface FlowBreakdown {
  base: number;
  tetap: number;
  harian: number;
  nabung: number;
  jatahSisa: number;
  lebih: number;
}

export interface PeriodComparison {
  categoryId: number;
  name: string;
  current: number;
  previous: number;
  delta: number;
}

export type SavingsMissionStatus = "aman" | "jaga" | "jebol";

function isFixedCategory(cat: LedgerCategory): boolean {
  return cat.kind === "expense" && cat.isFixed === true;
}

function isFlexibleCategory(cat: LedgerCategory): boolean {
  return cat.kind === "expense" && !cat.isFixed;
}

function daysInMonth(month: string): number {
  return Number(lastDayOfMonth(month).slice(8, 10));
}

function dayOf(date: string): number {
  return Number(date.slice(8, 10));
}

export function stampFor(spent: number, planDaily: number): DayStamp {
  if (planDaily <= 0) {
    return spent <= 0 ? "hemat" : "jebol";
  }
  if (spent <= planDaily) {
    return "hemat";
  }
  if (spent * 4 <= planDaily * 5) {
    return "pas";
  }
  return "jebol";
}

export function allowanceBase(
  month: string,
  settings: AllowanceSettings,
  categories: readonly LedgerCategory[],
  txns: readonly LedgerTxn[],
): number {
  void categories;
  if (settings.allowanceCategoryId === null) {
    return settings.monthlyAllowance;
  }

  let total = settings.monthlyAllowance;
  for (const txn of txns) {
    if (
      txn.type === "income" &&
      monthOf(txn.occurredOn) === month &&
      txn.categoryId !== settings.allowanceCategoryId
    ) {
      total += txn.amount;
    }
  }
  return total;
}

export function fixedBills(
  month: string,
  asOf: string,
  categories: readonly LedgerCategory[],
  txns: readonly LedgerTxn[],
): FixedBill[] {
  const prevMonth = shiftMonth(month, -1);
  const asOfMonth = monthOf(asOf);
  const asOfDay = dayOf(asOf);

  const paidByCat = new Map<number, number>();
  const paidOnByCat = new Map<number, string>();
  const prevByCat = new Map<number, number>();

  for (const txn of txns) {
    if (txn.categoryId === null) {
      continue;
    }
    if (txn.type !== "expense" && txn.type !== "refund") {
      continue;
    }
    const txnMonth = monthOf(txn.occurredOn);
    const delta = txn.type === "expense" ? txn.amount : -txn.amount;

    if (txnMonth === month) {
      paidByCat.set(txn.categoryId, (paidByCat.get(txn.categoryId) ?? 0) + delta);
      if (txn.type === "expense") {
        const earliest = paidOnByCat.get(txn.categoryId);
        if (earliest === undefined || txn.occurredOn < earliest) {
          paidOnByCat.set(txn.categoryId, txn.occurredOn);
        }
      }
    } else if (txnMonth === prevMonth) {
      prevByCat.set(txn.categoryId, (prevByCat.get(txn.categoryId) ?? 0) + delta);
    }
  }

  const bills: FixedBill[] = [];
  for (const cat of categories) {
    if (!isFixedCategory(cat) || cat.archived === true) {
      continue;
    }
    const dueDay = cat.dueDay ?? null;
    const paid = paidByCat.get(cat.id) ?? 0;
    const paidOn = paidOnByCat.get(cat.id) ?? null;

    if (paid > 0) {
      bills.push({
        categoryId: cat.id,
        name: cat.name,
        dueDay,
        paid,
        paidOn,
        expected: paid,
        estimated: false,
        status: "paid",
      });
    } else {
      const prevNet = prevByCat.get(cat.id) ?? 0;
      const expected = prevNet > 0 ? prevNet : 0;
      const isOverdue =
        month < asOfMonth ||
        (month === asOfMonth && dueDay !== null && asOfDay > dueDay);
      bills.push({
        categoryId: cat.id,
        name: cat.name,
        dueDay,
        paid,
        paidOn,
        expected,
        estimated: true,
        status: isOverdue ? "overdue" : "due",
      });
    }
  }

  bills.sort((a, b) => {
    if (a.dueDay === null && b.dueDay !== null) {
      return 1;
    }
    if (a.dueDay !== null && b.dueDay === null) {
      return -1;
    }
    if (a.dueDay !== null && b.dueDay !== null && a.dueDay !== b.dueDay) {
      return a.dueDay - b.dueDay;
    }
    return a.name.localeCompare(b.name);
  });

  return bills;
}

export function allowancePlan(
  month: string,
  asOf: string,
  settings: AllowanceSettings,
  categories: readonly LedgerCategory[],
  txns: readonly LedgerTxn[],
): AllowancePlan {
  const n = daysInMonth(month);
  const asOfMonth = monthOf(asOf);
  const effectiveToday =
    month < asOfMonth ? n + 1 : month > asOfMonth ? 0 : dayOf(asOf);

  const base = allowanceBase(month, settings, categories, txns);
  const bills = fixedBills(month, asOf, categories, txns);

  let fixedPaid = 0;
  let fixedDue = 0;
  for (const bill of bills) {
    fixedPaid += bill.paid;
    if (bill.status !== "paid") {
      fixedDue += bill.expected;
    }
  }
  const fixedTotal = fixedPaid + fixedDue;

  const planDaily = Math.max(
    0,
    Math.floor((base - fixedTotal - settings.savingsFloor) / n),
  );

  const flexibleIds = new Set<number>();
  for (const cat of categories) {
    if (isFlexibleCategory(cat)) {
      flexibleIds.add(cat.id);
    }
  }

  const dailySpend = new Array<number>(n).fill(0);
  for (const txn of txns) {
    if (
      monthOf(txn.occurredOn) !== month ||
      txn.categoryId === null ||
      !flexibleIds.has(txn.categoryId)
    ) {
      continue;
    }
    const d = dayOf(txn.occurredOn);
    if (d < 1 || d > n || d > effectiveToday) {
      continue;
    }
    if (txn.type === "expense") {
      dailySpend[d - 1] += txn.amount;
    } else if (txn.type === "refund") {
      dailySpend[d - 1] -= txn.amount;
    }
  }

  const days: AllowanceDay[] = [];
  const counts = { hemat: 0, pas: 0, jebol: 0 };
  let flexibleSpent = 0;

  for (let d = 1; d <= n; d += 1) {
    const date = `${month}-${String(d).padStart(2, "0")}`;
    const spent = d <= effectiveToday ? dailySpend[d - 1] : 0;
    const stamp = d < effectiveToday ? stampFor(spent, planDaily) : null;
    if (stamp !== null) {
      counts[stamp] += 1;
    }
    flexibleSpent += spent;
    days.push({ date, spent, stamp });
  }

  let hematStreak = 0;
  const lastCompletedIdx = Math.min(n, effectiveToday - 1) - 1;
  for (let i = lastCompletedIdx; i >= 0; i -= 1) {
    if (days[i].stamp === "hemat") {
      hematStreak += 1;
    } else {
      break;
    }
  }

  const remaining =
    base - fixedPaid - fixedDue - settings.savingsFloor - flexibleSpent;
  const daysLeft = Math.max(0, Math.min(n, n - effectiveToday));
  const currentDaily =
    daysLeft > 0 ? Math.floor(Math.max(0, remaining) / daysLeft) : null;

  return {
    month,
    base,
    fixedPaid,
    fixedDue,
    fixedTotal,
    savingsFloor: settings.savingsFloor,
    planDaily,
    flexibleSpent,
    remaining,
    daysLeft,
    currentDaily,
    days,
    counts,
    hematStreak,
  };
}

export function flowBreakdown(plan: AllowancePlan): FlowBreakdown {
  return {
    base: plan.base,
    tetap: plan.fixedTotal,
    harian: plan.flexibleSpent,
    nabung: plan.savingsFloor,
    jatahSisa: plan.remaining > 0 ? plan.remaining : 0,
    lebih: plan.remaining < 0 ? -plan.remaining : 0,
  };
}

export function samePeriodComparison(
  month: string,
  asOf: string,
  categories: readonly LedgerCategory[],
  txns: readonly LedgerTxn[],
): PeriodComparison[] {
  const prevMonth = shiftMonth(month, -1);
  const currentCutoff =
    month === monthOf(asOf) ? dayOf(asOf) : daysInMonth(month);
  const prevCutoff = Math.min(currentCutoff, daysInMonth(prevMonth));

  const currentMap = new Map<number, number>();
  const prevMap = new Map<number, number>();

  for (const txn of txns) {
    if (txn.categoryId === null) {
      continue;
    }
    if (txn.type !== "expense" && txn.type !== "refund") {
      continue;
    }
    const txnMonth = monthOf(txn.occurredOn);
    const d = dayOf(txn.occurredOn);
    const delta = txn.type === "expense" ? txn.amount : -txn.amount;

    if (txnMonth === month && d >= 1 && d <= currentCutoff) {
      currentMap.set(
        txn.categoryId,
        (currentMap.get(txn.categoryId) ?? 0) + delta,
      );
    } else if (txnMonth === prevMonth && d >= 1 && d <= prevCutoff) {
      prevMap.set(txn.categoryId, (prevMap.get(txn.categoryId) ?? 0) + delta);
    }
  }

  const items: PeriodComparison[] = [];
  for (const cat of categories) {
    if (!isFlexibleCategory(cat) || cat.archived === true) {
      continue;
    }
    const current = currentMap.get(cat.id) ?? 0;
    const previous = prevMap.get(cat.id) ?? 0;
    if (current === 0 && previous === 0) {
      continue;
    }
    items.push({
      categoryId: cat.id,
      name: cat.name,
      current,
      previous,
      delta: current - previous,
    });
  }

  items.sort((a, b) => b.current - a.current || a.categoryId - b.categoryId);
  return items;
}

export function savingsMission(plan: AllowancePlan): SavingsMissionStatus {
  if (plan.remaining < 0) {
    return "jebol";
  }
  if (plan.currentDaily === null || plan.currentDaily >= plan.planDaily) {
    return "aman";
  }
  return "jaga";
}

export function hematRecord(
  currentMonth: string,
  asOf: string,
  settings: AllowanceSettings,
  categories: readonly LedgerCategory[],
  txns: readonly LedgerTxn[],
  lookback = 12,
): { month: string; hemat: number } | null {
  if (lookback <= 0) {
    return null;
  }

  const monthsWithTxns = new Set<string>();
  for (const txn of txns) {
    monthsWithTxns.add(monthOf(txn.occurredOn));
  }

  let best: { month: string; hemat: number } | null = null;
  for (let i = lookback; i >= 1; i -= 1) {
    const m = shiftMonth(currentMonth, -i);
    if (!monthsWithTxns.has(m)) {
      continue;
    }
    const hemat = allowancePlan(m, asOf, settings, categories, txns).counts
      .hemat;
    if (best === null || hemat >= best.hemat) {
      best = { month: m, hemat };
    }
  }

  return best;
}

export const WEALTH_LEVELS = [
  1_000_000, 2_500_000, 5_000_000, 10_000_000, 25_000_000, 50_000_000,
  100_000_000,
] as const;

export interface WealthGoalHistoryPoint {
  month: string;
  value: number;
}

export interface WealthMilestone {
  month: string;
  threshold: number;
}

export interface WealthGoalSummary {
  level: number;
  previousTarget: number;
  nextTarget: number | null;
  monthlyGrowth: number | null;
  etaMonths: number | null;
  etaMonth: string | null;
  milestones: WealthMilestone[];
}

export function wealthGoal(
  current: number,
  history: readonly WealthGoalHistoryPoint[],
  currentMonth: string,
): WealthGoalSummary {
  let level = 0;
  let previousTarget = 0;
  let nextTarget: number | null = null;

  for (const threshold of WEALTH_LEVELS) {
    if (threshold <= current) {
      level += 1;
      previousTarget = threshold;
    } else if (nextTarget === null) {
      nextTarget = threshold;
    }
  }

  const threeMonthsAgo = shiftMonth(currentMonth, -3);
  const pastPoint = history.find((point) => point.month === threeMonthsAgo);
  const monthlyGrowth =
    pastPoint !== undefined ? Math.floor((current - pastPoint.value) / 3) : null;

  let etaMonths: number | null = null;
  let etaMonth: string | null = null;
  if (nextTarget !== null && monthlyGrowth !== null && monthlyGrowth > 0) {
    const remaining = nextTarget - current;
    etaMonths = Math.floor((remaining + monthlyGrowth - 1) / monthlyGrowth);
    etaMonth = shiftMonth(currentMonth, etaMonths);
  }

  const sortedHistory = [...history].sort((a, b) =>
    a.month.localeCompare(b.month),
  );
  const milestones: WealthMilestone[] = [];
  for (let i = 1; i < sortedHistory.length; i += 1) {
    const prev = sortedHistory[i - 1];
    const curr = sortedHistory[i];
    for (const threshold of WEALTH_LEVELS) {
      if (prev.value < threshold && curr.value >= threshold) {
        milestones.push({ month: curr.month, threshold });
      }
    }
  }

  return {
    level,
    previousTarget,
    nextTarget,
    monthlyGrowth,
    etaMonths,
    etaMonth,
    milestones,
  };
}
