import { describe, expect, it } from "vitest";
import {
  parseEntry,
  type ParseAccount,
  type ParseCategory,
} from "@/lib/telegram/parse";

const ACCOUNTS: ParseAccount[] = [
  { id: 1, name: "BCA", aliases: ["bca", "rek"], active: true },
  { id: 2, name: "GoPay", aliases: ["gopay", "gp"], active: true },
  { id: 3, name: "Bank Mandiri", aliases: [], active: true },
  { id: 4, name: "OVO Lama", aliases: ["ovo"], active: false },
];

const CATEGORIES: ParseCategory[] = [
  {
    id: 10,
    name: "Makan",
    kind: "expense",
    aliases: ["makan", "food", "jajan"],
    archived: false,
  },
  {
    id: 11,
    name: "Transport",
    kind: "expense",
    aliases: ["transport", "ojol", "gojek"],
    archived: false,
  },
  {
    id: 12,
    name: "Hiburan Lama",
    kind: "expense",
    aliases: ["hiburan"],
    archived: true,
  },
  {
    id: 20,
    name: "Uang Saku",
    kind: "income",
    aliases: ["uangsaku", "saku", "kiriman"],
    archived: false,
  },
  {
    id: 21,
    name: "Beasiswa",
    kind: "income",
    aliases: ["beasiswa"],
    archived: false,
  },
];

const TODAY = "2026-12-10";

const ctx = {
  accounts: ACCOUNTS,
  categories: CATEGORIES,
  today: TODAY,
};

describe("telegram parseEntry", () => {
  it('parses expense "35k makan gopay"', () => {
    expect(parseEntry("35k makan gopay", ctx)).toEqual({
      kind: "expense",
      amount: 35_000,
      accountId: 2,
      categoryId: 10,
      occurredOn: TODAY,
      note: "",
    });
  });

  it('parses income "+2jt uang saku bca" matching the two-word category', () => {
    expect(parseEntry("+2jt uang saku bca", ctx)).toEqual({
      kind: "income",
      amount: 2_000_000,
      accountId: 1,
      categoryId: 20,
      occurredOn: TODAY,
      note: "",
    });
  });

  it('parses transfer with fee "tf 200k bca gopay fee 1k"', () => {
    expect(parseEntry("tf 200k bca gopay fee 1k", ctx)).toEqual({
      kind: "transfer",
      amount: 200_000,
      accountId: 1,
      toAccountId: 2,
      fee: 1_000,
      occurredOn: TODAY,
      note: "",
    });
  });

  it('parses refund "refund 20k makan gopay" and "balik"', () => {
    expect(parseEntry("refund 20k makan gopay", ctx)).toEqual({
      kind: "refund",
      amount: 20_000,
      accountId: 2,
      categoryId: 10,
      occurredOn: TODAY,
      note: "",
    });

    expect(parseEntry("BALIK   15rb   gopay   makan  Salah Pesan", ctx)).toEqual(
      {
        kind: "refund",
        amount: 15_000,
        accountId: 2,
        categoryId: 10,
        occurredOn: TODAY,
        note: "Salah Pesan",
      },
    );
  });

  it('returns an error listing account aliases for "35k makan" (missing account)', () => {
    const res = parseEntry("35k makan", ctx);
    expect(res.kind).toBe("error");
    if (res.kind === "error") {
      expect(res.message).toContain("bca");
      expect(res.message).toContain("gopay");
      expect(res.message).toContain("gp");
      expect(res.message).not.toContain("ovo"); // inactive account excluded
    }
  });

  it("returns an error for an unknown category and lists valid category aliases", () => {
    const res = parseEntry("35k nongkrong gopay", ctx);
    expect(res.kind).toBe("error");
    if (res.kind === "error") {
      expect(res.message).toContain("makan");
      expect(res.message).toContain("transport");
      expect(res.message).not.toContain("hiburan"); // archived category excluded
      expect(res.message).not.toContain("beasiswa"); // income category excluded
    }
  });

  it("returns an error when an alias is shared by two active accounts", () => {
    const ambiguousAccounts: ParseAccount[] = [
      { id: 1, name: "BCA", aliases: ["bank"], active: true },
      { id: 2, name: "Mandiri", aliases: ["bank"], active: true },
    ];
    const res = parseEntry("35k makan bank", {
      ...ctx,
      accounts: ambiguousAccounts,
    });
    expect(res.kind).toBe("error");
    if (res.kind === "error") {
      expect(res.message.toLowerCase()).toContain("ambigu");
    }
  });

  it('returns an error for same-account transfer "tf 200k bca bca"', () => {
    const res = parseEntry("tf 200k bca bca", ctx);
    expect(res.kind).toBe("error");
  });

  it('parses "kemarin 20k makan gopay" as yesterday', () => {
    expect(parseEntry("kemarin 20k makan gopay", ctx)).toEqual({
      kind: "expense",
      amount: 20_000,
      accountId: 2,
      categoryId: 10,
      occurredOn: "2026-12-09",
      note: "",
    });
  });

  it('parses "05/12 20k makan gopay" as current year', () => {
    expect(parseEntry("05/12 20k makan gopay", ctx)).toEqual({
      kind: "expense",
      amount: 20_000,
      accountId: 2,
      categoryId: 10,
      occurredOn: "2026-12-05",
      note: "",
    });
  });

  it('parses "31/12 ..." when today is 2026-12-10 as 2025-12-31', () => {
    expect(parseEntry("31/12 20k makan gopay", ctx)).toEqual({
      kind: "expense",
      amount: 20_000,
      accountId: 2,
      categoryId: 10,
      occurredOn: "2025-12-31",
      note: "",
    });
  });

  it("preserves note casing and token order", () => {
    const res = parseEntry("35k Kopi makan Kenangan gopay Es", ctx);
    expect(res).toEqual({
      kind: "expense",
      amount: 35_000,
      accountId: 2,
      categoryId: 10,
      occurredOn: TODAY,
      note: "Kopi Kenangan Es",
    });
  });

  it('parses "/saldo@dompetbot" as a command', () => {
    expect(parseEntry("/saldo@dompetbot", ctx)).toEqual({
      kind: "command",
      command: "saldo",
    });
    expect(parseEntry("  /HELP@DompetBot  ", ctx)).toEqual({
      kind: "command",
      command: "help",
    });
    expect(parseEntry("/bulan", ctx)).toEqual({
      kind: "command",
      command: "bulan",
    });
    expect(parseEntry("/undo", ctx)).toEqual({
      kind: "command",
      command: "undo",
    });
    expect(parseEntry("/start", ctx)).toEqual({
      kind: "command",
      command: "start",
    });
  });

  it("matches account name with spaces removed and handles transfer note + admin fee", () => {
    expect(parseEntry("25k makan bankmandiri", ctx)).toEqual({
      kind: "expense",
      amount: 25_000,
      accountId: 3,
      categoryId: 10,
      occurredOn: TODAY,
      note: "",
    });

    expect(
      parseEntry("transfer 100k bca gp Top Up admin 2.5k Bulanan", ctx),
    ).toEqual({
      kind: "transfer",
      amount: 100_000,
      accountId: 1,
      toAccountId: 2,
      fee: 2_500,
      occurredOn: TODAY,
      note: "Top Up Bulanan",
    });
  });

  it("rejects inactive accounts, archived categories, and invalid amounts", () => {
    expect(parseEntry("20k makan ovo", ctx).kind).toBe("error");
    expect(parseEntry("20k hiburan gopay", ctx).kind).toBe("error");
    expect(parseEntry("abc makan gopay", ctx).kind).toBe("error");
    expect(parseEntry("35k makan bca gopay", ctx).kind).toBe("error");
    expect(parseEntry("35k makan ojol gopay", ctx).kind).toBe("error");
  });
});
