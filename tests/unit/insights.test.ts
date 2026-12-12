import { describe, expect, it } from "vitest";
import {
  budgetStatus,
  categoryTrends,
  groupHistory,
  leaks,
  monthRange,
  netWorthHistory,
  staleDevices,
  type BudgetCategory,
  type StaleDeviceInput,
} from "@/lib/insights";
import {
  balances,
  lastDayOfMonth,
  type LedgerAccount,
  type LedgerCategory,
  type LedgerTxn,
  type LedgerValuation,
} from "@/lib/ledger";

describe("monthRange", () => {
  it("crosses year boundaries and returns oldest first", () => {
    expect(monthRange("2026-02", 4)).toEqual([
      "2025-11",
      "2025-12",
      "2026-01",
      "2026-02",
    ]);
  });

  it("returns empty array when n <= 0", () => {
    expect(monthRange("2026-02", 0)).toEqual([]);
  });
});

describe("categoryTrends", () => {
  const categories: LedgerCategory[] = [
    { id: 1, name: "Makan", kind: "expense", group: "needs" },
    { id: 2, name: "Ngopi", kind: "expense", group: "wants" },
    { id: 3, name: "Transport", kind: "expense", group: "needs" },
    { id: 4, name: "Uang Saku", kind: "income", group: null },
  ];

  it("gives deltaPct null when last month was 0 and sorts by absolute delta desc", () => {
    const txns: LedgerTxn[] = [
      // Previous month (2026-01)
      {
        id: 1,
        occurredOn: "2026-01-10",
        type: "expense",
        amount: 300_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 1,
        parentId: null,
      },
      {
        id: 2,
        occurredOn: "2026-01-12",
        type: "expense",
        amount: 100_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 3,
        parentId: null,
      },
      // Current month (2026-02)
      {
        id: 3,
        occurredOn: "2026-02-05",
        type: "expense",
        amount: 100_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 1,
        parentId: null,
      },
      {
        id: 4,
        occurredOn: "2026-02-06",
        type: "expense",
        amount: 150_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 2,
        parentId: null,
      },
      {
        id: 5,
        occurredOn: "2026-02-07",
        type: "expense",
        amount: 120_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 3,
        parentId: null,
      },
    ];

    const trends = categoryTrends("2026-02", categories, txns);

    expect(trends).toHaveLength(3);
    // Makan: delta -200k (abs 200k)
    expect(trends[0]).toMatchObject({
      categoryId: 1,
      name: "Makan",
      current: 100_000,
      previous: 300_000,
      delta: -200_000,
    });
    expect(trends[0].deltaPct).toBeCloseTo(-2 / 3);

    // Ngopi: previous 0, current 150k => deltaPct null (abs 150k)
    expect(trends[1]).toEqual({
      categoryId: 2,
      name: "Ngopi",
      current: 150_000,
      previous: 0,
      delta: 150_000,
      deltaPct: null,
    });

    // Transport: delta +20k (abs 20k)
    expect(trends[2]).toMatchObject({
      categoryId: 3,
      delta: 20_000,
      deltaPct: 0.2,
    });
  });
});

describe("groupHistory", () => {
  it("computes monthly needs, wants, income, net, and savingsRate", () => {
    const accounts: LedgerAccount[] = [
      {
        id: 1,
        kind: "bank",
        openingBalance: 1_000_000,
        openingDate: "2026-01-01",
        active: true,
      },
    ];
    const categories: LedgerCategory[] = [
      { id: 1, name: "Makan", kind: "expense", group: "needs" },
      { id: 2, name: "Ngopi", kind: "expense", group: "wants" },
      { id: 3, name: "Uang Saku", kind: "income", group: null },
    ];
    const txns: LedgerTxn[] = [
      {
        id: 1,
        occurredOn: "2026-02-01",
        type: "income",
        amount: 1_000_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 3,
        parentId: null,
      },
      {
        id: 2,
        occurredOn: "2026-02-02",
        type: "expense",
        amount: 400_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 1,
        parentId: null,
      },
      {
        id: 3,
        occurredOn: "2026-02-03",
        type: "expense",
        amount: 100_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 2,
        parentId: null,
      },
    ];

    const hist = groupHistory("2026-02", 2, accounts, categories, txns);
    expect(hist).toEqual([
      {
        month: "2026-01",
        needs: 0,
        wants: 0,
        income: 0,
        net: 0,
        savingsRate: null,
      },
      {
        month: "2026-02",
        needs: 400_000,
        wants: 100_000,
        income: 1_000_000,
        net: 500_000,
        savingsRate: 0.5,
      },
    ]);
  });
});

describe("leaks", () => {
  const categories: LedgerCategory[] = [
    { id: 1, name: "Makan", kind: "expense", group: "needs" },
    { id: 2, name: "Biaya Admin", kind: "expense", group: "needs" },
    { id: 3, name: "Hiburan", kind: "expense", group: "wants" },
  ];

  it("counts only small expenses <= smallMax and sums transfer fee children + Biaya Admin into feesTotal", () => {
    const txns: LedgerTxn[] = [
      // 5 small Makan expenses of 20_000
      ...Array.from({ length: 5 }, (_, i) => ({
        id: i + 1,
        occurredOn: `2026-02-0${i + 1}`,
        type: "expense" as const,
        amount: 20_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 1,
        parentId: null,
      })),
      // 1 large Makan expense of 100_000 (excluded from small leaks)
      {
        id: 10,
        occurredOn: "2026-02-10",
        type: "expense",
        amount: 100_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 1,
        parentId: null,
      },
      // Transfer + fee child (parentId !== null, also Biaya Admin -> counted once)
      {
        id: 11,
        occurredOn: "2026-02-11",
        type: "transfer",
        amount: 200_000,
        accountId: 1,
        toAccountId: 2,
        categoryId: null,
        parentId: null,
      },
      {
        id: 12,
        occurredOn: "2026-02-11",
        type: "expense",
        amount: 2_500,
        accountId: 1,
        toAccountId: null,
        categoryId: 2,
        parentId: 11,
      },
      // Direct Biaya Admin expense without parentId
      {
        id: 13,
        occurredOn: "2026-02-15",
        type: "expense",
        amount: 6_500,
        accountId: 1,
        toAccountId: null,
        categoryId: 2,
        parentId: null,
      },
      // Transfer fee child in non-"Biaya Admin" category
      {
        id: 14,
        occurredOn: "2026-02-16",
        type: "expense",
        amount: 1_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 3,
        parentId: 11,
      },
    ];

    const res = leaks("2026-02", categories, txns);
    expect(res.items).toEqual([
      { categoryId: 1, name: "Makan", count: 5, total: 100_000 },
    ]);
    expect(res.feesTotal).toBe(10_000);
  });
});

describe("budgetStatus", () => {
  it("computes ratio 1.2 when spent 120_000 of a 100_000 budget and excludes categories without budget", () => {
    const categories: BudgetCategory[] = [
      {
        id: 1,
        name: "Makan",
        kind: "expense",
        group: "needs",
        monthlyBudget: 100_000,
      },
      {
        id: 2,
        name: "Transport",
        kind: "expense",
        group: "needs",
        monthlyBudget: 200_000,
      },
      {
        id: 3,
        name: "Lainnya",
        kind: "expense",
        group: "wants",
        monthlyBudget: null,
      },
    ];
    const txns: LedgerTxn[] = [
      {
        id: 1,
        occurredOn: "2026-02-05",
        type: "expense",
        amount: 120_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 1,
        parentId: null,
      },
      {
        id: 2,
        occurredOn: "2026-02-06",
        type: "expense",
        amount: 50_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 2,
        parentId: null,
      },
    ];

    const res = budgetStatus("2026-02", categories, txns);
    expect(res).toEqual([
      {
        categoryId: 1,
        name: "Makan",
        budget: 100_000,
        spent: 120_000,
        ratio: 1.2,
      },
      {
        categoryId: 2,
        name: "Transport",
        budget: 200_000,
        spent: 50_000,
        ratio: 0.25,
      },
    ]);
  });
});

describe("netWorthHistory", () => {
  it("matches balances at each month end on a 3-month scenario", () => {
    const accounts: LedgerAccount[] = [
      {
        id: 1,
        kind: "bank",
        openingBalance: 1_000_000,
        openingDate: "2025-12-01",
        active: true,
      },
      {
        id: 2,
        kind: "liability",
        openingBalance: -200_000,
        openingDate: "2025-12-01",
        active: true,
      },
    ];
    const txns: LedgerTxn[] = [
      {
        id: 1,
        occurredOn: "2025-12-15",
        type: "income",
        amount: 500_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 10,
        parentId: null,
      },
      {
        id: 2,
        occurredOn: "2026-01-10",
        type: "expense",
        amount: 300_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 1,
        parentId: null,
      },
      {
        id: 3,
        occurredOn: "2026-02-20",
        type: "transfer",
        amount: 100_000,
        accountId: 1,
        toAccountId: 2,
        categoryId: null,
        parentId: null,
      },
      {
        id: 4,
        occurredOn: "2026-02-25",
        type: "income",
        amount: 400_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 10,
        parentId: null,
      },
    ];

    const history = netWorthHistory("2026-02", 3, accounts, txns);
    expect(history.map((h) => h.month)).toEqual([
      "2025-12",
      "2026-01",
      "2026-02",
    ]);

    for (const point of history) {
      const endBal = balances(accounts, txns, lastDayOfMonth(point.month));
      let sum = 0;
      for (const v of endBal.values()) {
        sum += v;
      }
      expect(point.liquid).toBe(sum);
    }
    expect(history.map((h) => h.liquid)).toEqual([
      1_300_000, 1_000_000, 1_400_000,
    ]);
    expect(history.map((h) => h.investments)).toEqual([0, 0, 0]);
    expect(history.map((h) => h.total)).toEqual([
      1_300_000, 1_000_000, 1_400_000,
    ]);
  });

  it("excludes investment accounts from liquid and tracks investments + total across months", () => {
    const accounts: LedgerAccount[] = [
      {
        id: 1,
        kind: "bank",
        openingBalance: 3_000_000,
        openingDate: "2026-10-01",
        active: true,
      },
      {
        id: 2,
        kind: "investment",
        openingBalance: 0,
        openingDate: "2026-10-01",
        active: true,
      },
    ];
    const txns: LedgerTxn[] = [
      {
        id: 1,
        occurredOn: "2026-10-15",
        type: "transfer",
        amount: 1_000_000,
        accountId: 1,
        toAccountId: 2,
        categoryId: null,
        parentId: null,
      },
      {
        id: 2,
        occurredOn: "2026-12-05",
        type: "transfer",
        amount: 500_000,
        accountId: 1,
        toAccountId: 2,
        categoryId: null,
        parentId: null,
      },
    ];
    const valuations: LedgerValuation[] = [
      { accountId: 2, valuedOn: "2026-11-20", assetClass: "saham_us", value: 1_100_000 },
    ];

    const history = netWorthHistory("2026-12", 3, accounts, txns, valuations);
    expect(history).toEqual([
      // Oct: no snapshot yet -> value = cost = 1.000.000
      { month: "2026-10", liquid: 2_000_000, investments: 1_000_000, total: 3_000_000 },
      // Nov: snapshot 1.100.000
      { month: "2026-11", liquid: 2_000_000, investments: 1_100_000, total: 3_100_000 },
      // Dec: snapshot 1.100.000 + 500.000 topup = 1.600.000
      { month: "2026-12", liquid: 1_500_000, investments: 1_600_000, total: 3_100_000 },
    ]);
  });
});

describe("staleDevices", () => {
  it("flags devices unseen for >30 days or null, ignores <=29 days and sold/lost", () => {
    const today = "2026-03-31";
    const devices: (StaleDeviceInput & { id: number })[] = [
      { id: 1, status: "in_use", estimatedValue: 1_000_000, lastSeenAt: "2026-02-28" }, // 31 days ago -> stale
      { id: 2, status: "stored", estimatedValue: 500_000, lastSeenAt: "2026-03-02" }, // 29 days ago -> fresh
      { id: 3, status: "lent", estimatedValue: 200_000, lastSeenAt: null }, // null -> stale
      { id: 4, status: "sold", estimatedValue: 300_000, lastSeenAt: null }, // sold -> never stale
      { id: 5, status: "sold", estimatedValue: 300_000, lastSeenAt: "2025-01-01" }, // sold -> never stale
      { id: 6, status: "lost", estimatedValue: 300_000, lastSeenAt: null }, // lost -> not stale
    ];

    const stale = staleDevices(devices, today, 30);
    expect(stale.map((d) => d.id)).toEqual([1, 3]);
  });
});
