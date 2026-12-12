import { describe, expect, it } from "vitest";
import { reviewWeekStreak } from "@/lib/insights";
import {
  allowanceBase,
  allowancePlan,
  fixedBills,
  flowBreakdown,
  hematRecord,
  samePeriodComparison,
  savingsMission,
  stampFor,
  type AllowanceSettings,
  type LedgerCategory,
  type LedgerTxn,
} from "@/lib/ledger";

let nextTxnId = 1;
function makeTxn(
  overrides: Partial<LedgerTxn> & Pick<LedgerTxn, "occurredOn" | "type" | "amount">,
): LedgerTxn {
  return {
    id: nextTxnId++,
    accountId: 1,
    toAccountId: null,
    categoryId: null,
    parentId: null,
    ...overrides,
  };
}

describe("December 2026 daily allowance scenario", () => {
  const categories: LedgerCategory[] = [
    { id: 1, name: "Kiriman ortu", kind: "income", group: null },
    { id: 2, name: "Freelance", kind: "income", group: null },
    {
      id: 10,
      name: "Google One",
      kind: "expense",
      group: "needs",
      isFixed: true,
      dueDay: 3,
    },
    {
      id: 11,
      name: "Spotify",
      kind: "expense",
      group: "wants",
      isFixed: true,
      dueDay: 6,
    },
    {
      id: 12,
      name: "Canva",
      kind: "expense",
      group: "needs",
      isFixed: true,
      dueDay: 9,
    },
    {
      id: 13,
      name: "Pulsa",
      kind: "expense",
      group: "needs",
      isFixed: true,
      dueDay: 15,
    },
    { id: 20, name: "Makan", kind: "expense", group: "needs" },
    { id: 21, name: "Ngopi", kind: "expense", group: "wants" },
    { id: 22, name: "Biaya Admin", kind: "expense", group: "needs" },
  ];

  const settings: AllowanceSettings = {
    monthlyAllowance: 3_000_000,
    savingsFloor: 1_000_000,
    allowanceCategoryId: 1,
  };

  // Flexible daily spend for days 1..12:
  // 38k, 45k, 61k, 29k, 118k, 74k, 41k, 47k, 96k, 52k, 33k, 27k (sum = 661k)
  const txns: LedgerTxn[] = [
    // Future allowance income in same category -> base must stay 3_000_000
    makeTxn({
      occurredOn: "2026-12-25",
      type: "income",
      amount: 3_000_000,
      categoryId: 1,
    }),
    // Previous month Pulsa payment (for estimate)
    makeTxn({
      occurredOn: "2026-11-15",
      type: "expense",
      amount: 50_000,
      categoryId: 13,
    }),
    // Fixed bills paid in December
    makeTxn({
      occurredOn: "2026-12-03",
      type: "expense",
      amount: 84_000,
      categoryId: 10,
    }),
    makeTxn({
      occurredOn: "2026-12-06",
      type: "expense",
      amount: 35_000,
      categoryId: 11,
    }),
    makeTxn({
      occurredOn: "2026-12-09",
      type: "expense",
      amount: 45_000,
      categoryId: 12,
    }),
    // Day 1: 38_000 (Makan 28k + Ngopi 10k)
    makeTxn({ occurredOn: "2026-12-01", type: "expense", amount: 28_000, categoryId: 20 }),
    makeTxn({ occurredOn: "2026-12-01", type: "expense", amount: 10_000, categoryId: 21 }),
    // Day 2: 45_000
    makeTxn({ occurredOn: "2026-12-02", type: "expense", amount: 45_000, categoryId: 20 }),
    // Day 3: 61_000 (pas)
    makeTxn({ occurredOn: "2026-12-03", type: "expense", amount: 41_000, categoryId: 20 }),
    makeTxn({ occurredOn: "2026-12-03", type: "expense", amount: 20_000, categoryId: 21 }),
    // Day 4: 29_000 + transfer 500_000 (must not count) + child fee 2_500 (counts in day 4)
    makeTxn({
      id: 900,
      occurredOn: "2026-12-04",
      type: "transfer",
      amount: 500_000,
      accountId: 1,
      toAccountId: 2,
    }),
    makeTxn({
      occurredOn: "2026-12-04",
      type: "expense",
      amount: 2_500,
      categoryId: 22,
      parentId: 900,
    }),
    makeTxn({ occurredOn: "2026-12-04", type: "expense", amount: 26_500, categoryId: 20 }),
    // Day 5: 118_000 net (138_000 expense - 20_000 refund) (jebol)
    makeTxn({ occurredOn: "2026-12-05", type: "expense", amount: 138_000, categoryId: 21 }),
    makeTxn({ occurredOn: "2026-12-05", type: "refund", amount: 20_000, categoryId: 21 }),
    // Day 6: 74_000 (jebol)
    makeTxn({ occurredOn: "2026-12-06", type: "expense", amount: 74_000, categoryId: 20 }),
    // Day 7: 41_000 + adjustment (must not count)
    makeTxn({ occurredOn: "2026-12-07", type: "expense", amount: 41_000, categoryId: 20 }),
    makeTxn({ occurredOn: "2026-12-07", type: "adjustment", amount: -15_000 }),
    // Day 8: 47_000
    makeTxn({ occurredOn: "2026-12-08", type: "expense", amount: 47_000, categoryId: 20 }),
    // Day 9: 96_000 (jebol)
    makeTxn({ occurredOn: "2026-12-09", type: "expense", amount: 66_000, categoryId: 20 }),
    makeTxn({ occurredOn: "2026-12-09", type: "expense", amount: 30_000, categoryId: 21 }),
    // Day 10: 52_000 (hemat)
    makeTxn({ occurredOn: "2026-12-10", type: "expense", amount: 52_000, categoryId: 20 }),
    // Day 11: 33_000 (hemat)
    makeTxn({ occurredOn: "2026-12-11", type: "expense", amount: 33_000, categoryId: 21 }),
    // Day 12 (today): 27_000 (in progress -> no stamp)
    makeTxn({ occurredOn: "2026-12-12", type: "expense", amount: 27_000, categoryId: 20 }),
  ];

  it("matches every exact Rupiah figure, bill status, day stamp, flow breakdown, and mission status", () => {
    const bills = fixedBills("2026-12", "2026-12-12", categories, txns);
    expect(bills).toEqual([
      {
        categoryId: 10,
        name: "Google One",
        dueDay: 3,
        paid: 84_000,
        paidOn: "2026-12-03",
        expected: 84_000,
        estimated: false,
        status: "paid",
      },
      {
        categoryId: 11,
        name: "Spotify",
        dueDay: 6,
        paid: 35_000,
        paidOn: "2026-12-06",
        expected: 35_000,
        estimated: false,
        status: "paid",
      },
      {
        categoryId: 12,
        name: "Canva",
        dueDay: 9,
        paid: 45_000,
        paidOn: "2026-12-09",
        expected: 45_000,
        estimated: false,
        status: "paid",
      },
      {
        categoryId: 13,
        name: "Pulsa",
        dueDay: 15,
        paid: 0,
        paidOn: null,
        expected: 50_000,
        estimated: true,
        status: "due",
      },
    ]);

    const plan = allowancePlan("2026-12", "2026-12-12", settings, categories, txns);

    expect(plan.month).toBe("2026-12");
    expect(plan.base).toBe(3_000_000);
    expect(plan.fixedPaid).toBe(164_000);
    expect(plan.fixedDue).toBe(50_000);
    expect(plan.fixedTotal).toBe(214_000);
    expect(plan.savingsFloor).toBe(1_000_000);
    expect(plan.planDaily).toBe(57_612);
    expect(plan.flexibleSpent).toBe(661_000);
    expect(plan.remaining).toBe(1_125_000);
    expect(plan.daysLeft).toBe(19);
    expect(plan.currentDaily).toBe(59_210);
    expect(plan.counts).toEqual({ hemat: 7, pas: 1, jebol: 3 });
    expect(plan.hematStreak).toBe(2);

    expect(plan.days).toHaveLength(31);
    expect(plan.days[2]).toEqual({ date: "2026-12-03", spent: 61_000, stamp: "pas" });
    expect(plan.days[4]).toEqual({ date: "2026-12-05", spent: 118_000, stamp: "jebol" });
    expect(plan.days[5]).toEqual({ date: "2026-12-06", spent: 74_000, stamp: "jebol" });
    expect(plan.days[8]).toEqual({ date: "2026-12-09", spent: 96_000, stamp: "jebol" });
    expect(plan.days[11]).toEqual({ date: "2026-12-12", spent: 27_000, stamp: null });
    expect(plan.days[12]).toEqual({ date: "2026-12-13", spent: 0, stamp: null });

    const flow = flowBreakdown(plan);
    expect(flow).toEqual({
      base: 3_000_000,
      tetap: 214_000,
      harian: 661_000,
      nabung: 1_000_000,
      jatahSisa: 1_125_000,
      lebih: 0,
    });
    expect(flow.tetap + flow.harian + flow.nabung + flow.jatahSisa - flow.lebih).toBe(
      flow.base,
    );

    expect(savingsMission(plan)).toBe("aman");
  });

  it("marks Pulsa as overdue on 2026-12-16 and still due on 2026-12-15", () => {
    const onDueDay = fixedBills("2026-12", "2026-12-15", categories, txns);
    expect(onDueDay.find((b) => b.name === "Pulsa")?.status).toBe("due");

    const afterDueDay = fixedBills("2026-12", "2026-12-16", categories, txns);
    expect(afterDueDay.find((b) => b.name === "Pulsa")?.status).toBe("overdue");
  });
});

describe("stampFor boundary cases", () => {
  it("evaluates exact integer thresholds for hemat, pas (<=125%), jebol, and planDaily <= 0", () => {
    // 57_612 * 5 / 4 = 72_015 exact
    expect(stampFor(0, 57_612)).toBe("hemat");
    expect(stampFor(57_612, 57_612)).toBe("hemat");
    expect(stampFor(57_613, 57_612)).toBe("pas");
    expect(stampFor(72_015, 57_612)).toBe("pas");
    expect(stampFor(72_016, 57_612)).toBe("jebol");

    // Non-multiple of 4: 101 * 5 / 4 = 126.25 -> 126 is pas, 127 is jebol
    expect(stampFor(126, 101)).toBe("pas");
    expect(stampFor(127, 101)).toBe("jebol");

    // planDaily <= 0
    expect(stampFor(0, 0)).toBe("hemat");
    expect(stampFor(-5_000, 0)).toBe("hemat");
    expect(stampFor(1, 0)).toBe("jebol");
    expect(stampFor(0, -10_000)).toBe("hemat");
    expect(stampFor(1, -10_000)).toBe("jebol");
  });
});

describe("allowanceBase", () => {
  const categories: LedgerCategory[] = [
    { id: 1, name: "Kiriman ortu", kind: "income", group: null },
    { id: 2, name: "Freelance", kind: "income", group: null },
  ];
  const txns: LedgerTxn[] = [
    makeTxn({ occurredOn: "2026-12-01", type: "income", amount: 3_000_000, categoryId: 1 }),
    makeTxn({ occurredOn: "2026-12-10", type: "income", amount: 500_000, categoryId: 2 }),
    makeTxn({ occurredOn: "2026-11-10", type: "income", amount: 900_000, categoryId: 2 }),
  ];

  it("adds non-allowance income in the same month when allowanceCategoryId is set", () => {
    expect(
      allowanceBase(
        "2026-12",
        { monthlyAllowance: 3_000_000, savingsFloor: 1_000_000, allowanceCategoryId: 1 },
        categories,
        txns,
      ),
    ).toBe(3_500_000);
  });

  it("ignores other income when allowanceCategoryId is null", () => {
    expect(
      allowanceBase(
        "2026-12",
        { monthlyAllowance: 3_000_000, savingsFloor: 1_000_000, allowanceCategoryId: null },
        categories,
        txns,
      ),
    ).toBe(3_000_000);
  });
});

describe("fixedBills edge cases", () => {
  it("excludes archived categories, sorts dueDay asc with null last then name, and handles past months and refunds", () => {
    const categories: LedgerCategory[] = [
      { id: 1, name: "Zeta", kind: "expense", group: "needs", isFixed: true, dueDay: null },
      { id: 2, name: "Alpha", kind: "expense", group: "needs", isFixed: true, dueDay: null },
      { id: 3, name: "Beta", kind: "expense", group: "needs", isFixed: true, dueDay: 5 },
      { id: 4, name: "Aardvark", kind: "expense", group: "needs", isFixed: true, dueDay: 5 },
      {
        id: 5,
        name: "Archived",
        kind: "expense",
        group: "needs",
        isFixed: true,
        dueDay: 1,
        archived: true,
      },
      { id: 6, name: "Makan", kind: "expense", group: "needs", isFixed: false },
    ];
    const txns: LedgerTxn[] = [
      // Previous month net negative refund -> expected clamped to 0
      makeTxn({ occurredOn: "2026-10-05", type: "refund", amount: 25_000, categoryId: 1 }),
      // Paid across two dates -> paidOn is earliest
      makeTxn({ occurredOn: "2026-11-10", type: "expense", amount: 20_000, categoryId: 3 }),
      makeTxn({ occurredOn: "2026-11-04", type: "expense", amount: 15_000, categoryId: 3 }),
    ];

    const bills = fixedBills("2026-11", "2026-12-01", categories, txns);
    expect(bills.map((b) => b.name)).toEqual(["Aardvark", "Beta", "Alpha", "Zeta"]);

    const beta = bills.find((b) => b.name === "Beta")!;
    expect(beta.paid).toBe(35_000);
    expect(beta.paidOn).toBe("2026-11-04");
    expect(beta.status).toBe("paid");
    expect(beta.estimated).toBe(false);

    // Past month unpaid bills are overdue even when dueDay is null
    const zeta = bills.find((b) => b.name === "Zeta")!;
    expect(zeta.expected).toBe(0);
    expect(zeta.estimated).toBe(true);
    expect(zeta.status).toBe("overdue");
  });
});

describe("allowancePlan past, future, overspending, and mission states", () => {
  const categories: LedgerCategory[] = [
    { id: 1, name: "Kiriman", kind: "income", group: null },
    { id: 2, name: "Makan", kind: "expense", group: "needs" },
  ];
  const settings: AllowanceSettings = {
    monthlyAllowance: 1_500_000,
    savingsFloor: 500_000,
    allowanceCategoryId: 1,
  };

  it("stamps every day in a past month with daysLeft 0 and currentDaily null", () => {
    const txns: LedgerTxn[] = [
      makeTxn({ occurredOn: "2026-11-30", type: "expense", amount: 20_000, categoryId: 2 }),
      makeTxn({ occurredOn: "2026-11-29", type: "expense", amount: 100_000, categoryId: 2 }),
    ];
    const plan = allowancePlan("2026-11", "2026-12-05", settings, categories, txns);

    expect(plan.days).toHaveLength(30);
    expect(plan.days.every((d) => d.stamp !== null)).toBe(true);
    expect(plan.daysLeft).toBe(0);
    expect(plan.currentDaily).toBeNull();
    expect(plan.counts.hemat + plan.counts.pas + plan.counts.jebol).toBe(30);
    expect(plan.hematStreak).toBe(1);
    expect(savingsMission(plan)).toBe("aman");
  });

  it("leaves every day unstamped in a future month with daysLeft = N", () => {
    const txns: LedgerTxn[] = [
      makeTxn({ occurredOn: "2027-01-05", type: "expense", amount: 50_000, categoryId: 2 }),
    ];
    const plan = allowancePlan("2027-01", "2026-12-12", settings, categories, txns);

    expect(plan.days).toHaveLength(31);
    expect(plan.days.every((d) => d.stamp === null && d.spent === 0)).toBe(true);
    expect(plan.flexibleSpent).toBe(0);
    expect(plan.daysLeft).toBe(31);
    expect(plan.currentDaily).toBe(plan.planDaily);
    expect(plan.counts).toEqual({ hemat: 0, pas: 0, jebol: 0 });
    expect(plan.hematStreak).toBe(0);
  });

  it("handles overspending with lebih > 0, savingsMission jebol, and flow invariant", () => {
    const txns: LedgerTxn[] = [
      makeTxn({ occurredOn: "2026-12-01", type: "expense", amount: 1_250_000, categoryId: 2 }),
    ];
    const plan = allowancePlan("2026-12", "2026-12-10", settings, categories, txns);

    expect(plan.remaining).toBe(-250_000);
    expect(plan.currentDaily).toBe(0);
    expect(savingsMission(plan)).toBe("jebol");

    const flow = flowBreakdown(plan);
    expect(flow.jatahSisa).toBe(0);
    expect(flow.lebih).toBe(250_000);
    expect(flow.tetap + flow.harian + flow.nabung + flow.jatahSisa - flow.lebih).toBe(
      flow.base,
    );
  });

  it("returns jaga when remaining >= 0 but currentDaily < planDaily", () => {
    // base 1_500_000, savings 500_000 -> pool 1_000_000 -> planDaily = floor(1_000_000 / 31) = 32_258
    // Spend 500_000 by day 10 -> remaining 500_000, daysLeft 21 -> currentDaily = floor(500_000 / 21) = 23_809 < 32_258
    const txns: LedgerTxn[] = [
      makeTxn({ occurredOn: "2026-12-02", type: "expense", amount: 500_000, categoryId: 2 }),
    ];
    const plan = allowancePlan("2026-12", "2026-12-10", settings, categories, txns);

    expect(plan.remaining).toBe(500_000);
    expect(plan.currentDaily).toBe(23_809);
    expect(plan.currentDaily! < plan.planDaily).toBe(true);
    expect(savingsMission(plan)).toBe("jaga");
  });
});

describe("samePeriodComparison", () => {
  const categories: LedgerCategory[] = [
    { id: 1, name: "Makan", kind: "expense", group: "needs" },
    { id: 2, name: "Ngopi", kind: "expense", group: "wants" },
    { id: 3, name: "Transport", kind: "expense", group: "needs" },
    { id: 4, name: "Pulsa", kind: "expense", group: "needs", isFixed: true, dueDay: 15 },
    { id: 5, name: "Lama", kind: "expense", group: "wants", archived: true },
  ];

  it("compares 2026-03-31 against all of Feb 1-28 and excludes fixed/archived/zero categories", () => {
    const txns: LedgerTxn[] = [
      // February 2026 (28 days)
      makeTxn({ occurredOn: "2026-02-01", type: "expense", amount: 100_000, categoryId: 1 }),
      makeTxn({ occurredOn: "2026-02-28", type: "expense", amount: 80_000, categoryId: 1 }),
      makeTxn({ occurredOn: "2026-02-20", type: "expense", amount: 60_000, categoryId: 2 }),
      makeTxn({ occurredOn: "2026-02-15", type: "expense", amount: 50_000, categoryId: 4 }), // fixed
      makeTxn({ occurredOn: "2026-02-10", type: "expense", amount: 40_000, categoryId: 5 }), // archived
      // March 2026 (31 days)
      makeTxn({ occurredOn: "2026-03-05", type: "expense", amount: 120_000, categoryId: 1 }),
      makeTxn({ occurredOn: "2026-03-31", type: "expense", amount: 90_000, categoryId: 1 }),
      makeTxn({ occurredOn: "2026-03-31", type: "refund", amount: 10_000, categoryId: 1 }),
      makeTxn({ occurredOn: "2026-03-10", type: "expense", amount: 200_000, categoryId: 2 }),
      makeTxn({ occurredOn: "2026-03-15", type: "expense", amount: 50_000, categoryId: 4 }), // fixed
    ];

    const result = samePeriodComparison("2026-03", "2026-03-31", categories, txns);
    // Both Makan and Ngopi have current = 200_000 -> tie-break by categoryId asc (1 before 2)
    expect(result).toEqual([
      { categoryId: 1, name: "Makan", current: 200_000, previous: 180_000, delta: 20_000 },
      { categoryId: 2, name: "Ngopi", current: 200_000, previous: 60_000, delta: 140_000 },
    ]);
  });

  it("cuts off both current and previous months at the asOf day during the active month", () => {
    const txns: LedgerTxn[] = [
      makeTxn({ occurredOn: "2026-02-10", type: "expense", amount: 50_000, categoryId: 1 }),
      makeTxn({ occurredOn: "2026-02-11", type: "expense", amount: 999_000, categoryId: 1 }),
      makeTxn({ occurredOn: "2026-03-10", type: "expense", amount: 70_000, categoryId: 1 }),
      makeTxn({ occurredOn: "2026-03-11", type: "expense", amount: 888_000, categoryId: 1 }),
    ];

    const result = samePeriodComparison("2026-03", "2026-03-10", categories, txns);
    expect(result).toEqual([
      { categoryId: 1, name: "Makan", current: 70_000, previous: 50_000, delta: 20_000 },
    ]);
  });
});

describe("hematRecord", () => {
  const categories: LedgerCategory[] = [
    { id: 1, name: "Kiriman", kind: "income", group: null },
    { id: 2, name: "Makan", kind: "expense", group: "needs" },
  ];
  const settings: AllowanceSettings = {
    monthlyAllowance: 3_000_000,
    savingsFloor: 1_000_000,
    allowanceCategoryId: 1,
  };

  it("returns null when no lookback months have transactions", () => {
    const txns: LedgerTxn[] = [
      // Transaction only in currentMonth -> excluded from lookback
      makeTxn({ occurredOn: "2026-12-01", type: "expense", amount: 20_000, categoryId: 2 }),
    ];
    expect(hematRecord("2026-12", "2026-12-12", settings, categories, txns)).toBeNull();
  });

  it("skips empty months, picks highest hemat count, and breaks ties in favor of the latest month", () => {
    const txns: LedgerTxn[] = [
      // 2026-08 (31 days): 1 huge jebol day -> 30 hemat days
      makeTxn({ occurredOn: "2026-08-05", type: "expense", amount: 500_000, categoryId: 2 }),
      // 2026-09 (30 days): no overspend -> 30 hemat days (ties 2026-08; 2026-09 is later -> wins tie!)
      makeTxn({ occurredOn: "2026-09-01", type: "expense", amount: 10_000, categoryId: 2 }),
      // 2026-10 (31 days): 2 huge jebol days -> 29 hemat days
      makeTxn({ occurredOn: "2026-10-01", type: "expense", amount: 500_000, categoryId: 2 }),
      makeTxn({ occurredOn: "2026-10-02", type: "expense", amount: 500_000, categoryId: 2 }),
      // 2026-11: no transactions -> skipped even though 0 spent would be 30 hemat days
    ];

    expect(hematRecord("2026-12", "2026-12-12", settings, categories, txns)).toEqual({
      month: "2026-09",
      hemat: 30,
    });
  });
});

describe("reviewWeekStreak", () => {
  it("counts consecutive Monday-start weeks across a year boundary", () => {
    // 2025-12-22 (Mon), 2025-12-29 (Mon -> week spans 2025-12-29..2026-01-04), 2026-01-05 (Mon)
    const dates = ["2025-12-24", "2026-01-01", "2026-01-04", "2026-01-06"];
    expect(reviewWeekStreak(dates, "2026-01-07")).toBe(3);
  });

  it("starts from the previous week when the current week has no review yet", () => {
    // Today 2026-01-14 (week of 2026-01-12) has no review; previous weeks 2026-01-05 & 2025-12-29 do
    const dates = ["2025-12-31", "2026-01-05"];
    expect(reviewWeekStreak(dates, "2026-01-14")).toBe(2);
  });

  it("returns 0 when neither the current week nor the previous week has a review, or on empty input", () => {
    expect(reviewWeekStreak([], "2026-01-14")).toBe(0);
    expect(reviewWeekStreak(["2025-12-28"], "2026-01-14")).toBe(0);
  });
});
