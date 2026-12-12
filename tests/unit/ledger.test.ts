import { describe, expect, it } from "vitest";
import {
  balanceOf,
  balances,
  investedCost,
  investmentAllocation,
  investmentValue,
  lastDayOfMonth,
  monthSummary,
  netWorth,
  type LedgerAccount,
  type LedgerCategory,
  type LedgerTxn,
  type LedgerValuation,
} from "@/lib/ledger";

describe("lastDayOfMonth", () => {
  it("handles leap and non-leap Februaries as well as 30/31-day months", () => {
    expect(lastDayOfMonth("2028-02")).toBe("2028-02-29");
    expect(lastDayOfMonth("2026-02")).toBe("2026-02-28");
    expect(lastDayOfMonth("2026-11")).toBe("2026-11-30");
    expect(lastDayOfMonth("2026-12")).toBe("2026-12-31");
  });
});

describe("ledger November 2026 scenario", () => {
  const accounts: LedgerAccount[] = [
    {
      id: 1,
      kind: "bank",
      openingBalance: 5_000_000,
      openingDate: "2026-11-01",
      active: true,
    },
    {
      id: 2,
      kind: "ewallet",
      openingBalance: 0,
      openingDate: "2026-11-01",
      active: true,
    },
    {
      id: 3,
      kind: "liability",
      openingBalance: -200_000,
      openingDate: "2026-11-01",
      active: true,
    },
  ];

  const categories: LedgerCategory[] = [
    { id: 1, name: "Uang Saku", kind: "income", group: null },
    { id: 2, name: "Makan", kind: "expense", group: "needs" },
    { id: 3, name: "Biaya Admin", kind: "expense", group: "needs" },
    { id: 4, name: "Belanja", kind: "expense", group: "wants" },
    { id: 5, name: "Transport", kind: "expense", group: "needs" },
  ];

  const txns: LedgerTxn[] = [
    {
      id: 1,
      occurredOn: "2026-11-01",
      type: "income",
      amount: 3_000_000,
      accountId: 1,
      toAccountId: null,
      categoryId: 1,
      parentId: null,
    },
    {
      id: 2,
      occurredOn: "2026-11-02",
      type: "transfer",
      amount: 500_000,
      accountId: 1,
      toAccountId: 2,
      categoryId: null,
      parentId: null,
    },
    {
      id: 3,
      occurredOn: "2026-11-02",
      type: "expense",
      amount: 1_000,
      accountId: 1,
      toAccountId: null,
      categoryId: 3,
      parentId: 2,
    },
    {
      id: 4,
      occurredOn: "2026-11-03",
      type: "expense",
      amount: 35_000,
      accountId: 2,
      toAccountId: null,
      categoryId: 2,
      parentId: null,
    },
    {
      id: 5,
      occurredOn: "2026-11-05",
      type: "expense",
      amount: 150_000,
      accountId: 3,
      toAccountId: null,
      categoryId: 4,
      parentId: null,
    },
    {
      id: 6,
      occurredOn: "2026-11-06",
      type: "refund",
      amount: 20_000,
      accountId: 2,
      toAccountId: null,
      categoryId: 2,
      parentId: null,
    },
    {
      id: 7,
      occurredOn: "2026-11-25",
      type: "transfer",
      amount: 350_000,
      accountId: 1,
      toAccountId: 3,
      categoryId: null,
      parentId: null,
    },
    {
      id: 8,
      occurredOn: "2026-11-30",
      type: "adjustment",
      amount: -10_000,
      accountId: 2,
      toAccountId: null,
      categoryId: null,
      parentId: null,
    },
    {
      id: 9,
      occurredOn: "2026-12-01",
      type: "expense",
      amount: 99_000,
      accountId: 2,
      toAccountId: null,
      categoryId: 2,
      parentId: null,
    },
  ];

  it("computes every monthly summary figure, category breakdown, and end balance", () => {
    const summary = monthSummary("2026-11", accounts, categories, txns);

    expect(summary.month).toBe("2026-11");
    expect(summary.income).toBe(3_000_000);
    expect(summary.expenses).toBe(186_000);
    expect(summary.refunds).toBe(20_000);
    expect(summary.netExpenses).toBe(166_000);
    expect(summary.net).toBe(2_834_000);
    expect(summary.savingsRate).toBeCloseTo(2_834_000 / 3_000_000, 12);
    expect(summary.adjustments).toBe(-10_000);

    expect(summary.byCategory).toEqual([
      { categoryId: 4, name: "Belanja", group: "wants", spent: 150_000 },
      { categoryId: 2, name: "Makan", group: "needs", spent: 15_000 },
      { categoryId: 3, name: "Biaya Admin", group: "needs", spent: 1_000 },
    ]);
    expect(summary.byGroup).toEqual({
      needs: 16_000,
      wants: 150_000,
    });

    expect(summary.endBalances.get(1)).toBe(7_149_000);
    expect(summary.endBalances.get(2)).toBe(475_000);
    expect(summary.endBalances.get(3)).toBe(0);
    expect(summary.liquidNetWorth).toBe(7_624_000);
  });

  it("includes December transaction when computing all-time balances without asOf", () => {
    const allTime = balances(accounts, txns);
    expect(allTime.get(1)).toBe(7_149_000);
    expect(allTime.get(2)).toBe(376_000);
    expect(allTime.get(3)).toBe(0);
  });
});

describe("ledger edge cases", () => {
  it("returns null savingsRate when income is 0 and counts transfers as neither income nor expense", () => {
    const accounts: LedgerAccount[] = [
      { id: 1, kind: "bank", openingBalance: 1_000_000, openingDate: "2026-10-01", active: true },
      { id: 2, kind: "ewallet", openingBalance: 0, openingDate: "2026-10-01", active: true },
    ];
    const categories: LedgerCategory[] = [
      { id: 1, name: "Makan", kind: "expense", group: "needs" },
    ];
    const txns: LedgerTxn[] = [
      {
        id: 1,
        occurredOn: "2026-10-10",
        type: "transfer",
        amount: 250_000,
        accountId: 1,
        toAccountId: 2,
        categoryId: null,
        parentId: null,
      },
    ];

    const summary = monthSummary("2026-10", accounts, categories, txns);
    expect(summary.income).toBe(0);
    expect(summary.expenses).toBe(0);
    expect(summary.refunds).toBe(0);
    expect(summary.netExpenses).toBe(0);
    expect(summary.net).toBe(0);
    expect(summary.savingsRate).toBeNull();
    expect(summary.byCategory).toEqual([]);
    expect(summary.byGroup).toEqual({ needs: 0, wants: 0 });
    expect(summary.endBalances.get(1)).toBe(750_000);
    expect(summary.endBalances.get(2)).toBe(250_000);
    expect(summary.liquidNetWorth).toBe(1_000_000);
  });

  it("ignores transactions dated before an account's openingDate in balanceOf", () => {
    const account: LedgerAccount = {
      id: 1,
      kind: "bank",
      openingBalance: 1_000_000,
      openingDate: "2026-11-10",
      active: true,
    };
    const txns: LedgerTxn[] = [
      {
        id: 1,
        occurredOn: "2026-11-09",
        type: "expense",
        amount: 500_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 1,
        parentId: null,
      },
      {
        id: 2,
        occurredOn: "2026-11-09",
        type: "income",
        amount: 200_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 2,
        parentId: null,
      },
      {
        id: 3,
        occurredOn: "2026-11-10",
        type: "expense",
        amount: 50_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 1,
        parentId: null,
      },
    ];

    expect(balanceOf(account, txns)).toBe(950_000);
  });

  it("computes netWorth from liquid (including liabilities) and investments only, without devices", () => {
    const accounts: LedgerAccount[] = [
      { id: 1, kind: "bank", openingBalance: 2_000_000, openingDate: "2026-11-01", active: true },
      { id: 2, kind: "liability", openingBalance: -500_000, openingDate: "2026-11-01", active: true },
    ];

    const result = netWorth(accounts, []);
    expect(result).toEqual({
      liquid: 1_500_000,
      investments: 0,
      investedCost: 0,
      total: 1_500_000,
    });
    expect(result.total).toBe(result.liquid + result.investments);
  });
});

describe("investment ledger math (worked example & allocation)", () => {
  const bri: LedgerAccount = {
    id: 1,
    kind: "bank",
    openingBalance: 3_000_000,
    openingDate: "2026-12-01",
    active: true,
  };
  const pluang: LedgerAccount = {
    id: 2,
    kind: "investment",
    openingBalance: 0,
    openingDate: "2026-12-01",
    active: true,
  };
  const accounts: LedgerAccount[] = [bri, pluang];
  const categories: LedgerCategory[] = [
    { id: 1, name: "Uang Saku", kind: "income", group: null },
    { id: 2, name: "Makan", kind: "expense", group: "needs" },
  ];
  const baseTxns: LedgerTxn[] = [
    {
      id: 1,
      occurredOn: "2026-12-02",
      type: "transfer",
      amount: 1_000_000,
      accountId: 1,
      toAccountId: 2,
      categoryId: null,
      parentId: null,
    },
    {
      id: 2,
      occurredOn: "2026-12-15",
      type: "transfer",
      amount: 500_000,
      accountId: 1,
      toAccountId: 2,
      categoryId: null,
      parentId: null,
    },
    {
      id: 3,
      occurredOn: "2026-12-20",
      type: "transfer",
      amount: 200_000,
      accountId: 2,
      toAccountId: 1,
      categoryId: null,
      parentId: null,
    },
  ];
  const valuations: LedgerValuation[] = [
    { accountId: 2, valuedOn: "2026-12-10", assetClass: "saham_us", value: 600_000 },
    { accountId: 2, valuedOn: "2026-12-10", assetClass: "kripto", value: 300_000 },
    { accountId: 2, valuedOn: "2026-12-10", assetClass: "emas", value: 150_000 },
  ];

  it("matches the worked example at 2026-12-05, 2026-12-10, 2026-12-31, and December monthSummary", () => {
    // asOf 2026-12-05: no snapshot yet -> value = cost = 1.000.000, gain = 0
    const cost05 = investedCost(pluang, baseTxns, "2026-12-05");
    const val05 = investmentValue(pluang, baseTxns, valuations, "2026-12-05");
    expect(val05).toBe(1_000_000);
    expect(cost05).toBe(1_000_000);
    expect(val05 - cost05).toBe(0);

    // asOf 2026-12-10: snapshot total = 1.050.000, cost = 1.000.000, gain = 50.000
    const cost10 = investedCost(pluang, baseTxns, "2026-12-10");
    const val10 = investmentValue(pluang, baseTxns, valuations, "2026-12-10");
    expect(val10).toBe(1_050_000);
    expect(cost10).toBe(1_000_000);
    expect(val10 - cost10).toBe(50_000);

    // asOf 2026-12-31: snapshot 1.050.000 + 500.000 - 200.000 = 1.350.000, cost = 1.300.000, gain = 50.000
    const cost31 = investedCost(pluang, baseTxns, "2026-12-31");
    const val31 = investmentValue(pluang, baseTxns, valuations, "2026-12-31");
    expect(val31).toBe(1_350_000);
    expect(cost31).toBe(1_300_000);
    expect(val31 - cost31).toBe(50_000);
    expect(balanceOf(bri, baseTxns, "2026-12-31")).toBe(1_700_000);

    const nw = netWorth(accounts, baseTxns, valuations, "2026-12-31");
    expect(nw).toEqual({
      liquid: 1_700_000,
      investments: 1_350_000,
      investedCost: 1_300_000,
      total: 3_050_000,
    });

    // December monthSummary without income/expense
    const decEmpty = monthSummary("2026-12", accounts, categories, baseTxns);
    expect(decEmpty.income).toBe(0);
    expect(decEmpty.savingsRate).toBeNull();
    expect(decEmpty.liquidNetWorth).toBe(1_700_000);

    // Add income 2.000.000 to BRI on 12-01 and expense 500.000 from BRI
    const txnsWithCashflow: LedgerTxn[] = [
      ...baseTxns,
      {
        id: 4,
        occurredOn: "2026-12-01",
        type: "income",
        amount: 2_000_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 1,
        parentId: null,
      },
      {
        id: 5,
        occurredOn: "2026-12-03",
        type: "expense",
        amount: 500_000,
        accountId: 1,
        toAccountId: null,
        categoryId: 2,
        parentId: null,
      },
    ];
    const decWithFlow = monthSummary(
      "2026-12",
      accounts,
      categories,
      txnsWithCashflow,
    );
    expect(decWithFlow.income).toBe(2_000_000);
    expect(decWithFlow.netExpenses).toBe(500_000);
    expect(decWithFlow.savingsRate).toBeCloseTo(0.75, 12);
    expect(decWithFlow.liquidNetWorth).toBe(3_200_000);
  });

  it("does not double-count transfers on the same day as a snapshot and ignores snapshots before openingDate", () => {
    const txnsSameDay: LedgerTxn[] = [
      {
        id: 1,
        occurredOn: "2026-12-10",
        type: "transfer",
        amount: 1_000_000,
        accountId: 1,
        toAccountId: 2,
        categoryId: null,
        parentId: null,
      },
    ];
    const vals: LedgerValuation[] = [
      // Before openingDate -> ignored
      { accountId: 2, valuedOn: "2026-11-30", assetClass: "emas", value: 999_999 },
      // Same day as transfer -> snapshot already includes that day's transfer
      { accountId: 2, valuedOn: "2026-12-10", assetClass: "saham_us", value: 1_020_000 },
    ];
    expect(investmentValue(pluang, txnsSameDay, vals, "2026-12-05")).toBe(0);
    expect(investmentValue(pluang, txnsSameDay, vals, "2026-12-10")).toBe(1_020_000);
  });

  it("aggregates allocation across active investment accounts using each account's latest snapshot", () => {
    const bibit: LedgerAccount = {
      id: 3,
      kind: "investment",
      openingBalance: 0,
      openingDate: "2026-12-01",
      active: true,
    };
    const closedInv: LedgerAccount = {
      id: 4,
      kind: "investment",
      openingBalance: 0,
      openingDate: "2026-12-01",
      active: false,
    };
    const vals: LedgerValuation[] = [
      ...valuations,
      // Older Pluang snapshot should not be used when 2026-12-10 exists
      { accountId: 2, valuedOn: "2026-12-05", assetClass: "saham_us", value: 999_000 },
      // Bibit latest snapshot
      { accountId: 3, valuedOn: "2026-12-12", assetClass: "emas", value: 250_000 },
      { accountId: 3, valuedOn: "2026-12-12", assetClass: "saham_id", value: 200_000 },
      // Inactive account ignored
      { accountId: 4, valuedOn: "2026-12-12", assetClass: "lainnya", value: 500_000 },
    ];

    const alloc = investmentAllocation([bri, pluang, bibit, closedInv], vals, "2026-12-31");
    expect(alloc.total).toBe(1_500_000);
    expect(alloc.latestSnapshotDate).toBe("2026-12-12");
    expect(alloc.accountSnapshotDates.get(2)).toBe("2026-12-10");
    expect(alloc.accountSnapshotDates.get(3)).toBe("2026-12-12");
    expect(alloc.accountSnapshotDates.has(4)).toBe(false);
    expect(alloc.byClass).toEqual([
      { assetClass: "saham_us", value: 600_000, share: 600_000 / 1_500_000 },
      { assetClass: "emas", value: 400_000, share: 400_000 / 1_500_000 },
      { assetClass: "kripto", value: 300_000, share: 300_000 / 1_500_000 },
      { assetClass: "saham_id", value: 200_000, share: 200_000 / 1_500_000 },
    ]);
  });
});
