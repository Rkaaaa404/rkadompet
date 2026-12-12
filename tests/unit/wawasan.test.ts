import { describe, expect, it } from "vitest";
import {
  expenseCountInRange,
  monthRapor,
  pctChange,
  samePeriodGroups,
  weekdayPattern,
} from "@/lib/insights";
import type {
  AllowanceSettings,
  LedgerCategory,
  LedgerTxn,
} from "@/lib/ledger";

const SETTINGS: AllowanceSettings = {
  monthlyAllowance: 3_000_000,
  savingsFloor: 1_000_000,
  allowanceCategoryId: null,
};

const CATEGORIES: LedgerCategory[] = [
  { id: 10, name: "Kos", kind: "expense", group: "needs", isFixed: true },
  { id: 11, name: "Spotify", kind: "expense", group: "wants", isFixed: true },
  { id: 20, name: "Makan", kind: "expense", group: "needs" },
  { id: 21, name: "Ngopi", kind: "expense", group: "wants" },
  { id: 30, name: "Kiriman", kind: "income", group: null },
];

let nextId = 1;
function txn(
  occurredOn: string,
  type: LedgerTxn["type"],
  amount: number,
  categoryId: number | null,
): LedgerTxn {
  return {
    id: nextId++,
    occurredOn,
    type,
    amount,
    accountId: 1,
    toAccountId: type === "transfer" ? 2 : null,
    categoryId,
    parentId: null,
  };
}

function octoberMonth(fixed: number, harian: number): LedgerTxn[] {
  return [
    txn("2026-10-03", "expense", fixed, 10),
    txn("2026-10-10", "expense", harian, 20),
  ];
}

function octoberStamp(
  fixed: number,
  harian: number,
  settings: AllowanceSettings = SETTINGS,
) {
  const [row] = monthRapor(
    "2026-10",
    1,
    "2026-11-01",
    settings,
    CATEGORIES,
    octoberMonth(fixed, harian),
  );
  return row;
}

describe("monthRapor: completed months", () => {
  it("computes tersisih and the pas stamp for 850_000 against a 1_000_000 floor", () => {
    const row = octoberStamp(214_000, 1_936_000);
    expect(row).toEqual({
      month: "2026-10",
      base: 3_000_000,
      fixed: 214_000,
      harian: 1_936_000,
      tersisih: 850_000,
      projected: false,
      stamp: "pas",
    });
  });

  it("stamps jebol at 700_000 and hemat at 1_000_000", () => {
    expect(octoberStamp(214_000, 2_086_000).tersisih).toBe(700_000);
    expect(octoberStamp(214_000, 2_086_000).stamp).toBe("jebol");
    expect(octoberStamp(214_000, 1_786_000).tersisih).toBe(1_000_000);
    expect(octoberStamp(214_000, 1_786_000).stamp).toBe("hemat");
  });

  it("puts the pas/jebol boundary exactly at three quarters of the floor", () => {
    expect(octoberStamp(0, 2_250_000).stamp).toBe("pas");
    expect(octoberStamp(0, 2_250_001).stamp).toBe("jebol");
  });

  it("allows negative tersisih when spending exceeds the base", () => {
    const row = octoberStamp(214_000, 3_100_000);
    expect(row.tersisih).toBe(-314_000);
    expect(row.stamp).toBe("jebol");
  });

  it("uses a zero floor as hemat when not negative, otherwise jebol", () => {
    const noFloor = { ...SETTINGS, savingsFloor: 0 };
    expect(octoberStamp(0, 3_000_000, noFloor).stamp).toBe("hemat");
    expect(octoberStamp(0, 3_000_001, noFloor).stamp).toBe("jebol");
  });

  it("ignores transfers and treats a refund as less spending, not income", () => {
    const base = octoberMonth(214_000, 1_936_000);
    const withExtras = [
      ...base,
      txn("2026-10-12", "refund", 36_000, 20),
      txn("2026-10-13", "transfer", 500_000, null),
      txn("2026-10-14", "transfer", 250_000, 20),
      txn("2026-10-15", "income", 400_000, 30),
    ];
    const [row] = monthRapor(
      "2026-10",
      1,
      "2026-11-01",
      SETTINGS,
      CATEGORIES,
      withExtras,
    );
    expect(row.base).toBe(3_000_000);
    expect(row.fixed).toBe(214_000);
    expect(row.harian).toBe(1_900_000);
    expect(row.tersisih).toBe(886_000);
  });
});

describe("monthRapor: projection and range", () => {
  const txns = [
    txn("2026-12-03", "expense", 214_000, 10),
    txn("2026-12-05", "expense", 400_000, 20),
    txn("2026-12-12", "expense", 261_000, 21),
    txn("2026-12-20", "expense", 999_000, 20),
  ];

  it("projects the current month from the daily average", () => {
    const rows = monthRapor(
      "2026-12",
      1,
      "2026-12-12",
      SETTINGS,
      CATEGORIES,
      txns,
    );
    expect(rows).toHaveLength(1);
    // flexibleSpent 661_000 on day 12, 19 days left:
    // avg = floor(661_000 / 12) = 55_083, harian = 661_000 + 55_083 * 19
    expect(rows[0].harian).toBe(1_707_577);
    expect(rows[0].fixed).toBe(214_000);
    expect(rows[0].tersisih).toBe(3_000_000 - 214_000 - 1_707_577);
    expect(rows[0].projected).toBe(true);
    expect(rows[0].stamp).toBe("hemat");
  });

  it("skips months before the first transaction and after asOf", () => {
    const all = [...octoberMonth(214_000, 1_936_000), ...txns];
    const rows = monthRapor(
      "2026-12",
      6,
      "2026-12-12",
      SETTINGS,
      CATEGORIES,
      all,
    );
    expect(rows.map((r) => r.month)).toEqual([
      "2026-10",
      "2026-11",
      "2026-12",
    ]);
    expect(rows[1]).toMatchObject({ fixed: 0, harian: 0, tersisih: 3_000_000 });
    expect(rows.map((r) => r.projected)).toEqual([false, false, true]);

    const future = monthRapor(
      "2027-02",
      3,
      "2026-12-12",
      SETTINGS,
      CATEGORIES,
      all,
    );
    expect(future.map((r) => r.month)).toEqual(["2026-12"]);
  });

  it("returns nothing when there are no transactions", () => {
    expect(
      monthRapor("2026-12", 6, "2026-12-12", SETTINGS, CATEGORIES, []),
    ).toEqual([]);
  });
});

describe("weekdayPattern", () => {
  // 2026-03-02 is a Monday; one week window is Mon 2026-02-23 .. Sun 2026-03-01.
  const asOf = "2026-03-02";
  const txns = [
    txn("2026-02-23", "expense", 53_000, 20),
    txn("2026-02-24", "expense", 53_000, 20),
    txn("2026-02-25", "expense", 53_000, 21),
    txn("2026-02-26", "expense", 53_000, 20),
    txn("2026-02-27", "expense", 53_000, 20),
    txn("2026-02-28", "expense", 91_000, 20),
    txn("2026-03-01", "expense", 91_000, 21),
    // outside the window
    txn("2026-02-22", "expense", 999_000, 20),
    txn("2026-03-02", "expense", 999_000, 20),
    // never counted
    txn("2026-02-27", "expense", 500_000, 10),
    txn("2026-02-28", "transfer", 700_000, 20),
  ];

  it("averages flexible spend per weekday across a month boundary", () => {
    const pattern = weekdayPattern(asOf, CATEGORIES, txns, 1);
    expect(pattern.averages).toEqual([
      91_000, 53_000, 53_000, 53_000, 53_000, 53_000, 91_000,
    ]);
    expect(pattern.weekendAvg).toBe(91_000);
    expect(pattern.weekdayAvg).toBe(53_000);
    expect(pattern.ratioTenths).toBe(17);
    expect(pattern.heaviestDay).toBe(0);
  });

  it("subtracts refunds and floors the per-week average", () => {
    const pattern = weekdayPattern(
      asOf,
      CATEGORIES,
      [...txns, txn("2026-02-28", "refund", 1_000, 20)],
      2,
    );
    // Saturday: (91_000 - 1_000) / 2
    expect(pattern.averages[6]).toBe(45_000);
    // Sunday: the two-week window also reaches 2026-02-22 (999_000 + 91_000) / 2
    expect(pattern.averages[0]).toBe(545_000);
    expect(pattern.heaviestDay).toBe(0);
  });

  it("returns a null ratio when weekdays have no spending", () => {
    const pattern = weekdayPattern(
      asOf,
      CATEGORIES,
      [txn("2026-02-28", "expense", 91_000, 20)],
      1,
    );
    expect(pattern.weekdayAvg).toBe(0);
    expect(pattern.ratioTenths).toBeNull();
    expect(pattern.heaviestDay).toBe(6);
  });

  it("picks the first weekday on ties and is all zero without spending", () => {
    const empty = weekdayPattern(asOf, CATEGORIES, [], 8);
    expect(empty.averages).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(empty.heaviestDay).toBe(0);

    const odd = weekdayPattern(
      asOf,
      CATEGORIES,
      [txn("2026-03-01", "expense", 91_001, 20)],
      2,
    );
    expect(odd.averages[0]).toBe(45_500);
  });
});

describe("samePeriodGroups", () => {
  const txns = [
    // March (current): day 1..31
    txn("2026-03-01", "expense", 500_000, 10),
    txn("2026-03-05", "expense", 100_000, 20),
    txn("2026-03-06", "expense", 54_000, 11),
    txn("2026-03-31", "expense", 40_000, 21),
    // February (previous): day 1..28
    txn("2026-02-01", "expense", 500_000, 10),
    txn("2026-02-06", "expense", 54_000, 11),
    txn("2026-02-10", "expense", 50_000, 21),
    txn("2026-02-27", "expense", 80_000, 20),
    txn("2026-02-27", "refund", 20_000, 20),
    // never counted
    txn("2026-02-15", "transfer", 900_000, 20),
    txn("2026-01-31", "expense", 777_000, 20),
    txn("2026-04-01", "expense", 777_000, 20),
  ];

  it("compares March 1-31 with February 1-28", () => {
    const groups = samePeriodGroups("2026-03", "2026-03-31", CATEGORIES, txns);
    expect(groups.needs).toEqual({ current: 600_000, previous: 560_000 });
    expect(groups.wants).toEqual({ current: 94_000, previous: 104_000 });
    expect(groups.fixed).toEqual({ current: 554_000, previous: 554_000 });
  });

  it("cuts the previous month at the same day for a month in progress", () => {
    const groups = samePeriodGroups("2026-03", "2026-03-05", CATEGORIES, txns);
    expect(groups.needs).toEqual({ current: 600_000, previous: 500_000 });
    expect(groups.wants).toEqual({ current: 0, previous: 0 });
    expect(groups.fixed).toEqual({ current: 500_000, previous: 500_000 });
  });

  it("uses the full month for a completed month", () => {
    const extra = [...txns, txn("2026-01-29", "expense", 10_000, 20)];
    // February is complete (28 days); January is cut at day 28.
    const groups = samePeriodGroups("2026-02", "2026-03-01", CATEGORIES, extra);
    expect(groups.needs.current).toBe(560_000);
    expect(groups.needs.previous).toBe(0);
  });
});

describe("pctChange", () => {
  it("rounds to whole percent and returns null without a base", () => {
    expect(pctChange(142_000, 98_000)).toBe(45);
    expect(pctChange(45_000, 100_000)).toBe(-55);
    expect(pctChange(10, 0)).toBeNull();
    expect(pctChange(0, 0)).toBeNull();
  });
});

describe("expenseCountInRange", () => {
  it("counts expenses up to the cutoff day only", () => {
    const txns = [
      txn("2026-12-01", "expense", 10_000, 21),
      txn("2026-12-12", "expense", 10_000, 21),
      txn("2026-12-13", "expense", 10_000, 21),
      txn("2026-12-05", "refund", 10_000, 21),
      txn("2026-12-06", "expense", 10_000, 20),
      txn("2026-11-06", "expense", 10_000, 21),
    ];
    expect(expenseCountInRange("2026-12", "2026-12-12", 21, txns)).toBe(2);
    expect(expenseCountInRange("2026-12", "2027-01-01", 21, txns)).toBe(3);
  });
});
