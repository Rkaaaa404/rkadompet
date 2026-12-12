import { describe, expect, it } from "vitest";
import {
  buildReviewDots,
  buildTransactionsHref,
  currentWeekDatesInMonth,
  filterTransactions,
  parseTransactionFilter,
  summarizeMonthTransactions,
  type FilterableTransaction,
} from "@/lib/transaction-filters";

interface MockTxn extends FilterableTransaction {
  id: number;
  occurredOn: string;
}

const FIXED_IDS = new Set<number>([10, 11]);

const SAMPLE_TXNS: MockTxn[] = [
  {
    id: 1,
    occurredOn: "2026-12-12",
    type: "expense",
    amount: 25_000,
    categoryId: 20, // flexible
    fee: 0,
    reviewedAt: null,
  },
  {
    id: 2,
    occurredOn: "2026-12-12",
    type: "refund",
    amount: 5_000,
    categoryId: 20, // flexible refund
    fee: 0,
    reviewedAt: "2026-12-12 05:00:00",
  },
  {
    id: 3,
    occurredOn: "2026-12-10",
    type: "expense",
    amount: 84_000,
    categoryId: 10, // fixed
    fee: 0,
    reviewedAt: "2026-12-10 08:00:00",
  },
  {
    id: 4,
    occurredOn: "2026-12-10",
    type: "refund",
    amount: 14_000,
    categoryId: 10, // fixed refund
    fee: 0,
    reviewedAt: null,
  },
  {
    id: 5,
    occurredOn: "2026-12-09",
    type: "income",
    amount: 3_000_000,
    categoryId: 1,
    fee: 0,
    reviewedAt: "2026-12-09 09:00:00",
  },
  {
    id: 6,
    occurredOn: "2026-12-08",
    type: "transfer",
    amount: 200_000,
    categoryId: null,
    fee: 2_500,
    reviewedAt: "2026-12-08 10:00:00",
  },
  {
    id: 7,
    occurredOn: "2026-12-07",
    type: "adjustment",
    amount: -10_000,
    categoryId: null,
    fee: 0,
    reviewedAt: null,
  },
];

describe("parseTransactionFilter", () => {
  it("parses valid filters and defaults invalid or empty inputs to all", () => {
    expect(parseTransactionFilter(undefined)).toBe("all");
    expect(parseTransactionFilter("")).toBe("all");
    expect(parseTransactionFilter("unknown")).toBe("all");
    expect(parseTransactionFilter("harian")).toBe("harian");
    expect(parseTransactionFilter("tetap")).toBe("tetap");
    expect(parseTransactionFilter("masuk")).toBe("masuk");
    expect(parseTransactionFilter("transfer")).toBe("transfer");
    expect(parseTransactionFilter("belum")).toBe("belum");
    expect(parseTransactionFilter("unreviewed")).toBe("belum");
    expect(parseTransactionFilter(["tetap", "masuk"])).toBe("tetap");
  });
});

describe("filterTransactions", () => {
  it("returns all transactions for filter all", () => {
    const result = filterTransactions(SAMPLE_TXNS, "all", FIXED_IDS);
    expect(result.map((t) => t.id)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("matches flexible expenses and flexible refunds for harian", () => {
    const result = filterTransactions(SAMPLE_TXNS, "harian", FIXED_IDS);
    expect(result.map((t) => t.id)).toEqual([1, 2]);
  });

  it("matches fixed expenses and fixed refunds for tetap", () => {
    const result = filterTransactions(SAMPLE_TXNS, "tetap", FIXED_IDS);
    expect(result.map((t) => t.id)).toEqual([3, 4]);
  });

  it("matches income only for masuk", () => {
    const result = filterTransactions(SAMPLE_TXNS, "masuk", FIXED_IDS);
    expect(result.map((t) => t.id)).toEqual([5]);
  });

  it("matches transfers and adjustments for transfer", () => {
    const result = filterTransactions(SAMPLE_TXNS, "transfer", FIXED_IDS);
    expect(result.map((t) => t.id)).toEqual([6, 7]);
  });

  it("matches unreviewed transactions (reviewedAt === null) for belum", () => {
    const result = filterTransactions(SAMPLE_TXNS, "belum", FIXED_IDS);
    expect(result.map((t) => t.id)).toEqual([1, 4, 7]);
  });
});

describe("summarizeMonthTransactions", () => {
  it("separates harian, tetap, masuk, transfer; refunds reduce spending and transfers never count as spending", () => {
    const summary = summarizeMonthTransactions(SAMPLE_TXNS, FIXED_IDS);
    // harian: 25_000 - 5_000 (flexible refund) + 2_500 (transfer admin fee) = 22_500
    expect(summary.harian).toBe(22_500);
    // tetap: 84_000 - 14_000 (fixed refund) = 70_000
    expect(summary.tetap).toBe(70_000);
    // masuk: 3_000_000 (refunds never inflate income)
    expect(summary.masuk).toBe(3_000_000);
    // transfer: 200_000 (never counted as spending)
    expect(summary.transfer).toBe(200_000);
  });

  it("never counts fee-free transfers or adjustments as spending or income", () => {
    const onlyTransfersAndAdj: FilterableTransaction[] = [
      {
        type: "transfer",
        amount: 1_500_000,
        categoryId: null,
        fee: 0,
        reviewedAt: "2026-12-01 00:00:00",
      },
      {
        type: "adjustment",
        amount: 50_000,
        categoryId: null,
        fee: 0,
        reviewedAt: "2026-12-01 00:00:00",
      },
      {
        type: "adjustment",
        amount: -30_000,
        categoryId: null,
        fee: 0,
        reviewedAt: "2026-12-01 00:00:00",
      },
    ];
    expect(summarizeMonthTransactions(onlyTransfersAndAdj, FIXED_IDS)).toEqual({
      harian: 0,
      tetap: 0,
      masuk: 0,
      transfer: 1_500_000,
    });
  });
});

describe("currentWeekDatesInMonth", () => {
  it("returns Sunday through Saturday when the entire week is inside the month", () => {
    // 2026-12-12 is Saturday; week is Sun Dec 6 .. Sat Dec 12
    expect(currentWeekDatesInMonth("2026-12-12", "2026-12")).toEqual([
      "2026-12-06",
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
    ]);
  });

  it("skips days from the previous month when the week crosses the month start", () => {
    // 2026-12-02 is Wednesday; Sun Nov 29 and Mon Nov 30 are outside 2026-12
    expect(currentWeekDatesInMonth("2026-12-02", "2026-12")).toEqual([
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
    ]);
  });

  it("skips days from the next month when the week crosses the month end", () => {
    // 2026-12-30 is Wednesday; Fri Jan 1 and Sat Jan 2 are outside 2026-12
    expect(currentWeekDatesInMonth("2026-12-30", "2026-12")).toEqual([
      "2026-12-27",
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
    ]);
  });
});

describe("buildReviewDots", () => {
  it("shows stamped sun dots and unstamped hollow dots up to 7, prioritizing unstamped", () => {
    const recent = [
      { occurredOn: "2026-12-12", reviewedAt: null },
      { occurredOn: "2026-12-12", reviewedAt: null },
      { occurredOn: "2026-12-11", reviewedAt: null },
      { occurredOn: "2026-12-11", reviewedAt: null },
      { occurredOn: "2026-12-10", reviewedAt: "2026-12-10 10:00:00" },
      { occurredOn: "2026-12-10", reviewedAt: "2026-12-10 10:00:00" },
      { occurredOn: "2026-12-09", reviewedAt: "2026-12-09 10:00:00" },
      { occurredOn: "2026-12-08", reviewedAt: "2026-12-08 10:00:00" },
      // Older than 7 days -> ignored
      { occurredOn: "2026-12-01", reviewedAt: "2026-12-01 10:00:00" },
    ];
    expect(buildReviewDots(recent, "2026-12-12", 4)).toEqual([
      "stamped",
      "stamped",
      "stamped",
      "unstamped",
      "unstamped",
      "unstamped",
      "unstamped",
    ]);
  });

  it("caps at 7 unstamped dots when more than 7 transactions are unreviewed", () => {
    const recent = [
      { occurredOn: "2026-12-12", reviewedAt: "2026-12-12 01:00:00" },
      { occurredOn: "2026-12-12", reviewedAt: "2026-12-12 01:00:00" },
    ];
    expect(buildReviewDots(recent, "2026-12-12", 9)).toEqual([
      "unstamped",
      "unstamped",
      "unstamped",
      "unstamped",
      "unstamped",
      "unstamped",
      "unstamped",
    ]);
  });
});

describe("buildTransactionsHref", () => {
  it("preserves m, optional f, and optional account", () => {
    expect(buildTransactionsHref({ month: "2026-12" })).toBe(
      "/transactions?m=2026-12",
    );
    expect(
      buildTransactionsHref({ month: "2026-12", filter: "all", accountId: 3 }),
    ).toBe("/transactions?m=2026-12&account=3");
    expect(
      buildTransactionsHref({
        month: "2026-12",
        filter: "harian",
        accountId: 3,
      }),
    ).toBe("/transactions?m=2026-12&f=harian&account=3");
  });
});
