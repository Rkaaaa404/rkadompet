import { shiftMonth } from "./dates";
import {
  allowanceBase,
  allowancePlan,
  balances,
  investmentValue,
  lastDayOfMonth,
  monthSummary,
  type AllowanceSettings,
  type DayStamp,
  type DeviceStatus,
  type LedgerAccount,
  type LedgerCategory,
  type LedgerDevice,
  type LedgerTxn,
  type LedgerValuation,
} from "./ledger";
import { monthOf } from "./money";

export interface CategoryTrend {
  categoryId: number;
  name: string;
  current: number;
  previous: number;
  delta: number;
  deltaPct: number | null;
}

export interface GroupHistoryPoint {
  month: string;
  needs: number;
  wants: number;
  income: number;
  net: number;
  savingsRate: number | null;
}

export interface LeakCategory {
  categoryId: number;
  name: string;
  count: number;
  total: number;
}

export interface LeaksResult {
  items: LeakCategory[];
  feesTotal: number;
}

export interface LeaksOptions {
  smallMax?: number;
  minCount?: number;
}

export interface BudgetCategory extends LedgerCategory {
  monthlyBudget: number | null;
}

export interface BudgetStatusItem {
  categoryId: number;
  name: string;
  budget: number;
  spent: number;
  ratio: number;
}

export interface NetWorthHistoryPoint {
  month: string;
  liquid: number;
  investments: number;
  total: number;
}

export interface StaleDeviceInput extends LedgerDevice {
  lastSeenAt: string | null;
}

const TRACKED_DEVICE_STATUSES: ReadonlySet<DeviceStatus> = new Set([
  "in_use",
  "stored",
  "lent",
]);

const MS_PER_DAY = 86_400_000;

function parseUtcDateMs(dateStr: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return null;
  }
  const year = Number(dateStr.slice(0, 4));
  const month = Number(dateStr.slice(5, 7));
  const day = Number(dateStr.slice(8, 10));
  return Date.UTC(year, month - 1, day);
}

export function monthRange(endMonth: string, n: number): string[] {
  if (n <= 0) {
    return [];
  }
  const result: string[] = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    result.push(shiftMonth(endMonth, -i));
  }
  return result;
}

function netSpendByCategoryForMonth(
  month: string,
  txns: readonly LedgerTxn[],
): Map<number, number> {
  const totals = new Map<number, number>();
  for (const txn of txns) {
    if (!txn.occurredOn.startsWith(month) || txn.categoryId === null) {
      continue;
    }
    if (txn.type === "expense") {
      totals.set(txn.categoryId, (totals.get(txn.categoryId) ?? 0) + txn.amount);
    } else if (txn.type === "refund") {
      totals.set(txn.categoryId, (totals.get(txn.categoryId) ?? 0) - txn.amount);
    }
  }
  return totals;
}

export function categoryTrends(
  endMonth: string,
  categories: readonly LedgerCategory[],
  txns: readonly LedgerTxn[],
): CategoryTrend[] {
  const prevMonth = shiftMonth(endMonth, -1);
  const currentMap = netSpendByCategoryForMonth(endMonth, txns);
  const previousMap = netSpendByCategoryForMonth(prevMonth, txns);

  const trends: CategoryTrend[] = [];
  for (const cat of categories) {
    if (cat.kind !== "expense") {
      continue;
    }
    const current = currentMap.get(cat.id) ?? 0;
    const previous = previousMap.get(cat.id) ?? 0;
    if (current === 0 && previous === 0) {
      continue;
    }
    const delta = current - previous;
    const deltaPct = previous === 0 ? null : delta / previous;
    trends.push({
      categoryId: cat.id,
      name: cat.name,
      current,
      previous,
      delta,
      deltaPct,
    });
  }

  trends.sort(
    (a, b) =>
      Math.abs(b.delta) - Math.abs(a.delta) ||
      b.current - a.current ||
      a.categoryId - b.categoryId,
  );
  return trends;
}

export function groupHistory(
  endMonth: string,
  n: number,
  accounts: readonly LedgerAccount[],
  categories: readonly LedgerCategory[],
  txns: readonly LedgerTxn[],
): GroupHistoryPoint[] {
  const months = monthRange(endMonth, n);
  return months.map((month) => {
    const summary = monthSummary(month, accounts, categories, txns);
    return {
      month,
      needs: summary.byGroup.needs,
      wants: summary.byGroup.wants,
      income: summary.income,
      net: summary.net,
      savingsRate: summary.savingsRate,
    };
  });
}

export function leaks(
  month: string,
  categories: readonly LedgerCategory[],
  txns: readonly LedgerTxn[],
  options: LeaksOptions = {},
): LeaksResult {
  const smallMax = options.smallMax ?? 50_000;
  const minCount = options.minCount ?? 4;

  const expenseCatById = new Map<number, LedgerCategory>();
  const feeCategoryIds = new Set<number>();
  for (const cat of categories) {
    if (cat.kind === "expense") {
      expenseCatById.set(cat.id, cat);
      if (cat.name.trim().toLowerCase() === "biaya admin") {
        feeCategoryIds.add(cat.id);
      }
    }
  }

  const smallByCategory = new Map<number, { count: number; total: number }>();
  let feesTotal = 0;

  for (const txn of txns) {
    if (txn.type !== "expense" || !txn.occurredOn.startsWith(month)) {
      continue;
    }

    const isFee =
      txn.parentId !== null ||
      (txn.categoryId !== null && feeCategoryIds.has(txn.categoryId));
    if (isFee) {
      feesTotal += txn.amount;
    }

    if (
      txn.categoryId !== null &&
      expenseCatById.has(txn.categoryId) &&
      txn.amount <= smallMax
    ) {
      const entry = smallByCategory.get(txn.categoryId) ?? {
        count: 0,
        total: 0,
      };
      entry.count += 1;
      entry.total += txn.amount;
      smallByCategory.set(txn.categoryId, entry);
    }
  }

  const items: LeakCategory[] = [];
  for (const [categoryId, stats] of smallByCategory.entries()) {
    if (stats.count >= minCount) {
      const cat = expenseCatById.get(categoryId)!;
      items.push({
        categoryId,
        name: cat.name,
        count: stats.count,
        total: stats.total,
      });
    }
  }

  items.sort(
    (a, b) =>
      b.total - a.total ||
      b.count - a.count ||
      a.categoryId - b.categoryId,
  );

  return { items, feesTotal };
}

export function budgetStatus(
  month: string,
  categories: readonly BudgetCategory[],
  txns: readonly LedgerTxn[],
): BudgetStatusItem[] {
  const spendMap = netSpendByCategoryForMonth(month, txns);
  const items: BudgetStatusItem[] = [];

  for (const cat of categories) {
    if (
      cat.kind !== "expense" ||
      cat.monthlyBudget === null ||
      cat.monthlyBudget <= 0
    ) {
      continue;
    }
    const spent = spendMap.get(cat.id) ?? 0;
    const ratio = spent / cat.monthlyBudget;
    items.push({
      categoryId: cat.id,
      name: cat.name,
      budget: cat.monthlyBudget,
      spent,
      ratio,
    });
  }

  items.sort(
    (a, b) =>
      b.ratio - a.ratio ||
      b.spent - a.spent ||
      a.categoryId - b.categoryId,
  );
  return items;
}

export function netWorthHistory(
  endMonth: string,
  n: number,
  accounts: readonly LedgerAccount[],
  txns: readonly LedgerTxn[],
  valuations: readonly LedgerValuation[] = [],
): NetWorthHistoryPoint[] {
  const months = monthRange(endMonth, n);
  return months.map((month) => {
    const asOf = lastDayOfMonth(month);
    const endBalances = balances(accounts, txns, asOf);
    let liquid = 0;
    let investments = 0;
    for (const account of accounts) {
      if (account.kind === "investment") {
        investments += investmentValue(account, txns, valuations, asOf);
      } else {
        liquid += endBalances.get(account.id) ?? 0;
      }
    }
    return {
      month,
      liquid,
      investments,
      total: liquid + investments,
    };
  });
}

export function isDeviceStale(
  device: StaleDeviceInput,
  today: string,
  days = 30,
): boolean {
  if (!TRACKED_DEVICE_STATUSES.has(device.status)) {
    return false;
  }
  if (device.lastSeenAt === null) {
    return true;
  }
  const todayMs = parseUtcDateMs(today);
  const seenMs = parseUtcDateMs(device.lastSeenAt);
  if (todayMs === null || seenMs === null) {
    return true;
  }
  const diffDays = Math.floor((todayMs - seenMs) / MS_PER_DAY);
  return diffDays > days;
}

export function staleDevices<T extends StaleDeviceInput>(
  devices: readonly T[],
  today: string,
  days = 30,
): T[] {
  return devices.filter((device) => isDeviceStale(device, today, days));
}

const MS_PER_WEEK = 7 * MS_PER_DAY;

function mondayWeekStartMs(dateStr: string): number | null {
  const ms = parseUtcDateMs(dateStr);
  if (ms === null) {
    return null;
  }
  const dayOfWeek = new Date(ms).getUTCDay();
  const daysSinceMonday = (dayOfWeek + 6) % 7;
  return ms - daysSinceMonday * MS_PER_DAY;
}

export function reviewWeekStreak(
  reviewDates: readonly string[],
  today: string,
): number {
  const todayWeek = mondayWeekStartMs(today);
  if (todayWeek === null) {
    return 0;
  }

  const weeks = new Set<number>();
  for (const date of reviewDates) {
    const weekStart = mondayWeekStartMs(date);
    if (weekStart !== null) {
      weeks.add(weekStart);
    }
  }

  let cursor = weeks.has(todayWeek) ? todayWeek : todayWeek - MS_PER_WEEK;
  if (!weeks.has(cursor)) {
    return 0;
  }

  let streak = 0;
  while (weeks.has(cursor)) {
    streak += 1;
    cursor -= MS_PER_WEEK;
  }
  return streak;
}

// ---------------------------------------------------------------------------
// Wawasan (monthly analysis)
// ---------------------------------------------------------------------------

export interface RaporMonth {
  month: string;
  base: number;
  fixed: number;
  harian: number;
  tersisih: number;
  projected: boolean;
  stamp: DayStamp;
}

export interface WeekdayPattern {
  /** Index 0 = Sunday … 6 = Saturday. */
  averages: number[];
  weekendAvg: number;
  weekdayAvg: number;
  ratioTenths: number | null;
  heaviestDay: number;
}

export interface Pair {
  current: number;
  previous: number;
}

export interface SamePeriodGroups {
  needs: Pair;
  wants: Pair;
  fixed: Pair;
}

function isFixedExpense(cat: LedgerCategory): boolean {
  return cat.kind === "expense" && cat.isFixed === true;
}

function isFlexibleExpense(cat: LedgerCategory): boolean {
  return cat.kind === "expense" && !cat.isFixed;
}

function dayNumber(date: string): number {
  return Number(date.slice(8, 10));
}

function daysInMonthOf(month: string): number {
  return dayNumber(lastDayOfMonth(month));
}

function raporStamp(tersisih: number, floor: number): DayStamp {
  if (floor > 0) {
    if (tersisih >= floor) {
      return "hemat";
    }
    return tersisih * 4 >= floor * 3 ? "pas" : "jebol";
  }
  return tersisih >= 0 ? "hemat" : "jebol";
}

export function pctChange(current: number, previous: number): number | null {
  return previous > 0 ? Math.round(((current - previous) * 100) / previous) : null;
}

export function monthRapor(
  endMonth: string,
  n: number,
  asOf: string,
  settings: AllowanceSettings,
  categories: readonly LedgerCategory[],
  txns: readonly LedgerTxn[],
): RaporMonth[] {
  let earliest: string | null = null;
  for (const txn of txns) {
    if (earliest === null || txn.occurredOn < earliest) {
      earliest = txn.occurredOn;
    }
  }
  if (earliest === null) {
    return [];
  }
  const firstMonth = monthOf(earliest);
  const currentMonth = monthOf(asOf);

  const catById = new Map<number, LedgerCategory>();
  for (const cat of categories) {
    catById.set(cat.id, cat);
  }

  const spendByMonth = new Map<string, { fixed: number; harian: number }>();
  for (const txn of txns) {
    if (
      txn.categoryId === null ||
      (txn.type !== "expense" && txn.type !== "refund")
    ) {
      continue;
    }
    const cat = catById.get(txn.categoryId);
    if (cat === undefined || cat.kind !== "expense") {
      continue;
    }
    const month = monthOf(txn.occurredOn);
    const entry = spendByMonth.get(month) ?? { fixed: 0, harian: 0 };
    const signed = txn.type === "expense" ? txn.amount : -txn.amount;
    if (isFixedExpense(cat)) {
      entry.fixed += signed;
    } else {
      entry.harian += signed;
    }
    spendByMonth.set(month, entry);
  }

  const result: RaporMonth[] = [];
  for (const month of monthRange(endMonth, n)) {
    if (month > currentMonth || month < firstMonth) {
      continue;
    }

    let base: number;
    let fixed: number;
    let harian: number;
    const projected = month === currentMonth;

    if (projected) {
      const plan = allowancePlan(month, asOf, settings, categories, txns);
      const day = dayNumber(asOf);
      const avg = Math.floor(plan.flexibleSpent / day);
      base = plan.base;
      fixed = plan.fixedTotal;
      harian = plan.flexibleSpent + avg * plan.daysLeft;
    } else {
      const spend = spendByMonth.get(month) ?? { fixed: 0, harian: 0 };
      base = allowanceBase(month, settings, categories, txns);
      fixed = spend.fixed;
      harian = spend.harian;
    }

    const tersisih = base - fixed - harian;
    result.push({
      month,
      base,
      fixed,
      harian,
      tersisih,
      projected,
      stamp: raporStamp(tersisih, settings.savingsFloor),
    });
  }
  return result;
}

export function weekdayPattern(
  asOf: string,
  categories: readonly LedgerCategory[],
  txns: readonly LedgerTxn[],
  weeks = 8,
): WeekdayPattern {
  const flexibleIds = new Set<number>();
  for (const cat of categories) {
    if (isFlexibleExpense(cat)) {
      flexibleIds.add(cat.id);
    }
  }

  const totals = [0, 0, 0, 0, 0, 0, 0];
  const endMs = parseUtcDateMs(asOf);
  if (endMs !== null) {
    const startMs = endMs - weeks * 7 * MS_PER_DAY;
    for (const txn of txns) {
      if (
        txn.categoryId === null ||
        !flexibleIds.has(txn.categoryId) ||
        (txn.type !== "expense" && txn.type !== "refund")
      ) {
        continue;
      }
      const ms = parseUtcDateMs(txn.occurredOn);
      if (ms === null || ms < startMs || ms >= endMs) {
        continue;
      }
      const weekday = new Date(ms).getUTCDay();
      totals[weekday] += txn.type === "expense" ? txn.amount : -txn.amount;
    }
  }

  const averages = totals.map((total) => Math.floor(total / weeks));
  const weekendAvg = Math.floor((averages[0] + averages[6]) / 2);
  const weekdayAvg = Math.floor(
    (averages[1] + averages[2] + averages[3] + averages[4] + averages[5]) / 5,
  );
  const ratioTenths =
    weekdayAvg > 0 ? Math.floor((weekendAvg * 10) / weekdayAvg) : null;

  let heaviestDay = 0;
  for (let w = 1; w < 7; w += 1) {
    if (averages[w] > averages[heaviestDay]) {
      heaviestDay = w;
    }
  }

  return { averages, weekendAvg, weekdayAvg, ratioTenths, heaviestDay };
}

function periodCutoffs(
  month: string,
  asOf: string,
): { current: number; previous: number } {
  const current =
    month === monthOf(asOf) ? dayNumber(asOf) : daysInMonthOf(month);
  const previous = Math.min(current, daysInMonthOf(shiftMonth(month, -1)));
  return { current, previous };
}

export function samePeriodGroups(
  month: string,
  asOf: string,
  categories: readonly LedgerCategory[],
  txns: readonly LedgerTxn[],
): SamePeriodGroups {
  const prevMonth = shiftMonth(month, -1);
  const cutoffs = periodCutoffs(month, asOf);

  const catById = new Map<number, LedgerCategory>();
  for (const cat of categories) {
    catById.set(cat.id, cat);
  }

  const result: SamePeriodGroups = {
    needs: { current: 0, previous: 0 },
    wants: { current: 0, previous: 0 },
    fixed: { current: 0, previous: 0 },
  };

  for (const txn of txns) {
    if (
      txn.categoryId === null ||
      (txn.type !== "expense" && txn.type !== "refund")
    ) {
      continue;
    }
    const cat = catById.get(txn.categoryId);
    if (cat === undefined || cat.kind !== "expense") {
      continue;
    }
    const txnMonth = monthOf(txn.occurredOn);
    const day = dayNumber(txn.occurredOn);
    let side: "current" | "previous";
    if (txnMonth === month && day >= 1 && day <= cutoffs.current) {
      side = "current";
    } else if (txnMonth === prevMonth && day >= 1 && day <= cutoffs.previous) {
      side = "previous";
    } else {
      continue;
    }
    const signed = txn.type === "expense" ? txn.amount : -txn.amount;
    if (cat.group === "needs") {
      result.needs[side] += signed;
    } else if (cat.group === "wants") {
      result.wants[side] += signed;
    }
    if (isFixedExpense(cat)) {
      result.fixed[side] += signed;
    }
  }

  return result;
}

/** Number of expense transactions in a category over day 1..D of `month`. */
export function expenseCountInRange(
  month: string,
  asOf: string,
  categoryId: number,
  txns: readonly LedgerTxn[],
): number {
  const cutoff = periodCutoffs(month, asOf).current;
  let count = 0;
  for (const txn of txns) {
    if (
      txn.type === "expense" &&
      txn.categoryId === categoryId &&
      monthOf(txn.occurredOn) === month &&
      dayNumber(txn.occurredOn) <= cutoff
    ) {
      count += 1;
    }
  }
  return count;
}
