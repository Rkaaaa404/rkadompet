import { describe, expect, it } from "vitest";
import { transactionInput } from "@/lib/validate";

describe("transactionInput validation", () => {
  it("accepts valid income, expense, refund, transfer, and adjustment payloads", () => {
    expect(
      transactionInput.safeParse({
        type: "income",
        occurredOn: "2026-11-01",
        amount: 3_000_000,
        accountId: 1,
        categoryId: 1,
      }).success,
    ).toBe(true);

    expect(
      transactionInput.safeParse({
        type: "expense",
        occurredOn: "2026-11-03",
        amount: 35_000,
        accountId: 2,
        categoryId: 2,
        note: "Nasi padang",
      }).success,
    ).toBe(true);

    expect(
      transactionInput.safeParse({
        type: "refund",
        occurredOn: "2026-11-06",
        amount: 20_000,
        accountId: 2,
        categoryId: 2,
      }).success,
    ).toBe(true);

    expect(
      transactionInput.safeParse({
        type: "transfer",
        occurredOn: "2026-11-02",
        amount: 500_000,
        accountId: 1,
        toAccountId: 2,
      }).success,
    ).toBe(true);

    expect(
      transactionInput.safeParse({
        type: "adjustment",
        occurredOn: "2026-11-30",
        amount: -10_000,
        accountId: 2,
      }).success,
    ).toBe(true);

    expect(
      transactionInput.safeParse({
        type: "expense",
        occurredOn: "2028-02-29",
        amount: 10_000,
        accountId: 1,
        categoryId: 2,
      }).success,
    ).toBe(true);
  });

  it("rejects transfer to the same account or with a category", () => {
    expect(
      transactionInput.safeParse({
        type: "transfer",
        occurredOn: "2026-11-02",
        amount: 500_000,
        accountId: 1,
        toAccountId: 1,
      }).success,
    ).toBe(false);

    expect(
      transactionInput.safeParse({
        type: "transfer",
        occurredOn: "2026-11-02",
        amount: 500_000,
        accountId: 1,
        toAccountId: 2,
        categoryId: 3,
      }).success,
    ).toBe(false);
  });

  it("rejects expense without category or with toAccountId", () => {
    expect(
      transactionInput.safeParse({
        type: "expense",
        occurredOn: "2026-11-03",
        amount: 35_000,
        accountId: 2,
      }).success,
    ).toBe(false);

    expect(
      transactionInput.safeParse({
        type: "expense",
        occurredOn: "2026-11-03",
        amount: 35_000,
        accountId: 2,
        categoryId: 2,
        toAccountId: 1,
      }).success,
    ).toBe(false);
  });

  it("rejects zero, float, and negative amounts for expense, and zero for adjustment", () => {
    for (const amount of [0, 1.5, -5000]) {
      expect(
        transactionInput.safeParse({
          type: "expense",
          occurredOn: "2026-11-03",
          amount,
          accountId: 1,
          categoryId: 2,
        }).success,
      ).toBe(false);
    }

    expect(
      transactionInput.safeParse({
        type: "adjustment",
        occurredOn: "2026-11-30",
        amount: 0,
        accountId: 2,
      }).success,
    ).toBe(false);
  });

  it("rejects invalid calendar dates such as 2026-02-30", () => {
    for (const occurredOn of ["2026-02-30", "2026-02-29", "2026-13-01", "2026/11/01"]) {
      expect(
        transactionInput.safeParse({
          type: "expense",
          occurredOn,
          amount: 10_000,
          accountId: 1,
          categoryId: 2,
        }).success,
      ).toBe(false);
    }
  });
});
