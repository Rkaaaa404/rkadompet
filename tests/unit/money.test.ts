import { describe, expect, it } from "vitest";
import {
  formatIDR,
  formatRb,
  monthOf,
  parseAmount,
  todayJakarta,
} from "@/lib/money";

describe("formatIDR", () => {
  it("formats zero, positive, and negative Rupiah values with dot separators", () => {
    expect(formatIDR(0)).toBe("Rp 0");
    expect(formatIDR(-0)).toBe("Rp 0");
    expect(formatIDR(500)).toBe("Rp 500");
    expect(formatIDR(1000)).toBe("Rp 1.000");
    expect(formatIDR(1250000)).toBe("Rp 1.250.000");
    expect(formatIDR(-50000)).toBe("-Rp 50.000");
    expect(formatIDR(-1250000)).toBe("-Rp 1.250.000");
  });
});

describe("formatRb", () => {
  it("formats zero and sub-thousand amounts", () => {
    expect(formatRb(0)).toBe("0");
    expect(formatRb(-0)).toBe("0");
    expect(formatRb(1)).toBe("0rb");
    expect(formatRb(500)).toBe("0rb");
    expect(formatRb(999)).toBe("0rb");
    expect(formatRb(-500)).toBe("-0rb");
  });

  it("formats thousands rounded down without decimals", () => {
    expect(formatRb(1_000)).toBe("1rb");
    expect(formatRb(59_000)).toBe("59rb");
    expect(formatRb(59_999)).toBe("59rb");
    expect(formatRb(999_999)).toBe("999rb");
    expect(formatRb(-59_000)).toBe("-59rb");
    expect(formatRb(-59_999)).toBe("-59rb");
  });

  it("formats millions with one comma decimal rounded down and drops ,0", () => {
    expect(formatRb(1_000_000)).toBe("1jt");
    expect(formatRb(1_099_999)).toBe("1jt");
    expect(formatRb(1_125_000)).toBe("1,1jt");
    expect(formatRb(1_999_999)).toBe("1,9jt");
    expect(formatRb(3_000_000)).toBe("3jt");
    expect(formatRb(12_500_000)).toBe("12,5jt");
    expect(formatRb(-1_000_000)).toBe("-1jt");
    expect(formatRb(-1_125_000)).toBe("-1,1jt");
  });
});

describe("todayJakarta", () => {
  it("computes Asia/Jakarta calendar dates (UTC+7) across UTC midnight boundaries", () => {
    expect(todayJakarta(new Date("2026-11-30T17:30:00Z"))).toBe("2026-12-01");
    expect(todayJakarta(new Date("2026-12-01T16:59:00Z"))).toBe("2026-12-01");
    expect(todayJakarta(new Date("2026-12-01T17:00:00Z"))).toBe("2026-12-02");
  });
});

describe("monthOf", () => {
  it("extracts YYYY-MM from YYYY-MM-DD", () => {
    expect(monthOf("2026-11-30")).toBe("2026-11");
    expect(monthOf("2026-12-01")).toBe("2026-12");
  });
});

describe("parseAmount", () => {
  it("parses Indonesian shorthand with suffixes and optional Rp prefix", () => {
    expect(parseAmount("35k")).toBe(35_000);
    expect(parseAmount("35rb")).toBe(35_000);
    expect(parseAmount("35ribu")).toBe(35_000);
    expect(parseAmount("Rp 35k")).toBe(35_000);
    expect(parseAmount("rp35.000")).toBe(35_000);
    expect(parseAmount("1.5jt")).toBe(1_500_000);
    expect(parseAmount("1,5jt")).toBe(1_500_000);
    expect(parseAmount("2,25jt")).toBe(2_250_000);
    expect(parseAmount("1.5juta")).toBe(1_500_000);
    expect(parseAmount("RP 1,5 jt")).toBe(1_500_000);
  });

  it("parses thousands-separated numbers and plain digits", () => {
    expect(parseAmount("35.000")).toBe(35_000);
    expect(parseAmount("1.250.000")).toBe(1_250_000);
    expect(parseAmount("35,000")).toBe(35_000);
    expect(parseAmount("35000")).toBe(35_000);
  });

  it("rejects invalid, zero, negative, or ambiguous formats", () => {
    expect(parseAmount("1.5")).toBeNull();
    expect(parseAmount("35.00")).toBeNull();
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("   ")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
    expect(parseAmount("0")).toBeNull();
    expect(parseAmount("-5k")).toBeNull();
    expect(parseAmount("1.250,000")).toBeNull();
  });
});
