import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MoneyFlow } from "@/components/ringkasan/money-flow";
import { flowLayout } from "@/lib/flow-layout";
import type { FixedBill, FlowBreakdown, PeriodComparison } from "@/lib/ledger";

describe("flowLayout", () => {
  it("stacks the four groups in order without gaps summing to height", () => {
    const flow: FlowBreakdown = {
      base: 3_000_000,
      tetap: 214_000,
      harian: 661_000,
      nabung: 1_000_000,
      jatahSisa: 1_125_000,
      lebih: 0,
    };

    const categories = [
      { name: "Ngopi", amount: 142_000 },
      { name: "Makan", amount: 318_000 },
      { name: "Bensin", amount: 96_000 },
      { name: "Belanja", amount: 65_000 },
      { name: "Hiburan", amount: 40_000 },
    ];

    const result = flowLayout(flow, categories, { height: 240, minBand: 10 });

    expect(result.totalOutflow).toBe(3_000_000);
    expect(result.bands.map((b) => b.key)).toEqual([
      "tetap",
      "harian",
      "nabung",
      "jatahSisa",
    ]);

    const totalH = result.bands.reduce((sum, b) => sum + b.h, 0);
    expect(totalH).toBeCloseTo(240, 6);

    expect(result.bands[0].y).toBe(0);
    for (let i = 1; i < result.bands.length; i += 1) {
      expect(result.bands[i].y).toBeCloseTo(
        result.bands[i - 1].y + result.bands[i - 1].h,
        6,
      );
    }

    const harianBand = result.bands.find((b) => b.key === "harian")!;
    expect(result.harianCategories.map((c) => c.name)).toEqual([
      "Makan",
      "Ngopi",
      "Bensin",
      "Belanja",
      "Hiburan",
    ]);
    const catTotalH = result.harianCategories.reduce((sum, c) => sum + c.h, 0);
    expect(catTotalH).toBeCloseTo(harianBand.h, 6);
    expect(result.harianCategories[0].y).toBeCloseTo(harianBand.y, 6);
    for (let i = 1; i < result.harianCategories.length; i += 1) {
      expect(result.harianCategories[i].y).toBeCloseTo(
        result.harianCategories[i - 1].y + result.harianCategories[i - 1].h,
        6,
      );
    }
  });

  it("gives tiny values at least minBand by taking space from the largest band", () => {
    const flow: FlowBreakdown = {
      base: 10_000_000,
      tetap: 5_000,
      harian: 10_000,
      nabung: 2_000_000,
      jatahSisa: 7_985_000,
      lebih: 0,
    };

    const result = flowLayout(
      flow,
      [{ name: "Makan", amount: 10_000 }],
      { height: 200, minBand: 14 },
    );

    const tetap = result.bands.find((b) => b.key === "tetap")!;
    const harian = result.bands.find((b) => b.key === "harian")!;
    const nabung = result.bands.find((b) => b.key === "nabung")!;
    const jatahSisa = result.bands.find((b) => b.key === "jatahSisa")!;

    expect(tetap.h).toBeCloseTo(14, 6);
    expect(harian.h).toBeCloseTo(14, 6);
    // Nabung was not the largest band so it stays proportional (40px)
    expect(nabung.h).toBeCloseTo(40, 6);
    // Largest band (jatahSisa) absorbs the deficit
    expect(jatahSisa.h).toBeCloseTo(200 - 14 - 14 - 40, 6);
    expect(tetap.h + harian.h + nabung.h + jatahSisa.h).toBeCloseTo(200, 6);
  });

  it("omits zero-value groups from bands", () => {
    const flow: FlowBreakdown = {
      base: 2_000_000,
      tetap: 0,
      harian: 500_000,
      nabung: 0,
      jatahSisa: 1_500_000,
      lebih: 0,
    };

    const result = flowLayout(
      flow,
      [
        { name: "Makan", amount: 500_000 },
        { name: "ZeroCat", amount: 0 },
      ],
      { height: 100, minBand: 10 },
    );

    expect(result.bands.map((b) => b.key)).toEqual(["harian", "jatahSisa"]);
    expect(result.bands[0].h).toBeCloseTo(25, 6);
    expect(result.bands[1].h).toBeCloseTo(75, 6);
    expect(result.harianCategories).toHaveLength(1);
    expect(result.harianCategories[0].name).toBe("Makan");
    expect(result.harianCategories[0].h).toBeCloseTo(25, 6);
  });

  it("adds Lainnya when harian exceeds the sum of flexible categories", () => {
    const flow: FlowBreakdown = {
      base: 1_000_000,
      tetap: 0,
      harian: 400_000,
      nabung: 300_000,
      jatahSisa: 300_000,
      lebih: 0,
    };

    const result = flowLayout(
      flow,
      [{ name: "Makan", amount: 250_000 }],
      { height: 200, minBand: 8 },
    );

    expect(result.harianCategories.map((c) => [c.name, c.value])).toEqual([
      ["Makan", 250_000],
      ["Lainnya", 150_000],
    ]);

    const harianBand = result.bands.find((b) => b.key === "harian")!;
    const sumCatH = result.harianCategories.reduce((s, c) => s + c.h, 0);
    expect(sumCatH).toBeCloseTo(harianBand.h, 6);
  });

  it("includes lebih band when overspending", () => {
    const flow: FlowBreakdown = {
      base: 2_000_000,
      tetap: 300_000,
      harian: 1_200_000,
      nabung: 1_000_000,
      jatahSisa: 0,
      lebih: 500_000,
    };

    const result = flowLayout(
      flow,
      [{ name: "Makan", amount: 1_200_000 }],
      { height: 200, minBand: 10 },
    );

    expect(result.totalOutflow).toBe(2_500_000);
    expect(result.bands.map((b) => b.key)).toEqual([
      "tetap",
      "harian",
      "nabung",
      "lebih",
    ]);
    const totalH = result.bands.reduce((sum, b) => sum + b.h, 0);
    expect(totalH).toBeCloseTo(200, 6);
  });

  it("returns empty bands without dividing by zero for an all-zero input", () => {
    const flow: FlowBreakdown = {
      base: 0,
      tetap: 0,
      harian: 0,
      nabung: 0,
      jatahSisa: 0,
      lebih: 0,
    };

    const result = flowLayout(flow, [], { height: 240, minBand: 12 });

    expect(result.totalOutflow).toBe(0);
    expect(result.bands).toEqual([]);
    expect(result.harianCategories).toEqual([]);
  });
});

describe("MoneyFlow rendering states", () => {
  const sampleBills: FixedBill[] = [
    {
      categoryId: 1,
      name: "Google One",
      dueDay: 3,
      paid: 84_000,
      paidOn: "2026-12-03",
      expected: 84_000,
      estimated: false,
      status: "paid",
    },
    {
      categoryId: 2,
      name: "Pulsa",
      dueDay: 15,
      paid: 0,
      paidOn: null,
      expected: 50_000,
      estimated: true,
      status: "due",
    },
  ];

  const sampleComparison: PeriodComparison[] = [
    {
      categoryId: 10,
      name: "Makan",
      current: 318_000,
      previous: 296_000,
      delta: 22_000,
    },
    {
      categoryId: 11,
      name: "Ngopi dengan nama panjang sekali",
      current: 142_000,
      previous: 98_000,
      delta: 44_000,
    },
  ];

  it("renders normal data without NaN and truncates long category names", () => {
    const html = renderToStaticMarkup(
      createElement(MoneyFlow, {
        month: "2026-12",
        today: "2026-12-12",
        flow: {
          base: 3_000_000,
          tetap: 134_000,
          harian: 460_000,
          nabung: 1_000_000,
          jatahSisa: 1_406_000,
          lebih: 0,
        },
        harianRows: sampleComparison.map((c) => ({
          name: c.name,
          amount: c.current,
        })),
        fixedBills: sampleBills,
        daysLeft: 19,
        currentDaily: 74_000,
        prevShortMonth: "Nov",
        comparison: sampleComparison,
        transfersTotal: 200_000,
      }),
    );

    expect(html).not.toContain("NaN");
    expect(html).toContain("Ke mana uangmu");
    expect(html).toContain("Uang bulan ini");
    expect(html).toContain("50rb belum");
    expect(html).toContain("Ngopi dengan n…");
    expect(html).toContain("Transfer antar akunmu (200rb) tidak dihitung.");
  });

  it("renders cleanly when a group is 0 and with a single category", () => {
    const html = renderToStaticMarkup(
      createElement(MoneyFlow, {
        month: "2026-12",
        today: "2026-12-12",
        flow: {
          base: 2_000_000,
          tetap: 0,
          harian: 500_000,
          nabung: 0,
          jatahSisa: 1_500_000,
          lebih: 0,
        },
        harianRows: [{ name: "Makan", amount: 500_000 }],
        fixedBills: [],
        daysLeft: 19,
        currentDaily: 78_947,
        prevShortMonth: "Nov",
        comparison: [
          {
            categoryId: 10,
            name: "Makan",
            current: 500_000,
            previous: 500_000,
            delta: 0,
          },
        ],
        transfersTotal: 0,
      }),
    );

    expect(html).not.toContain("NaN");
    expect(html).toContain("Makan");
    expect(html).toContain("sama vs Nov");
    expect(html).not.toContain("Transfer antar akunmu");
  });

  it("renders overspending (lebih > 0) with warning caption and Lebih block", () => {
    const html = renderToStaticMarkup(
      createElement(MoneyFlow, {
        month: "2026-12",
        today: "2026-12-12",
        flow: {
          base: 2_000_000,
          tetap: 300_000,
          harian: 1_200_000,
          nabung: 1_000_000,
          jatahSisa: 0,
          lebih: 500_000,
        },
        harianRows: [{ name: "Makan", amount: 1_200_000 }],
        fixedBills: [],
        daysLeft: 19,
        currentDaily: 0,
        prevShortMonth: "Nov",
        comparison: [],
        transfersTotal: 0,
      }),
    );

    expect(html).not.toContain("NaN");
    expect(html).toContain("Lebih");
    expect(html).toContain("Pengeluaranmu sudah melewati uang bulan ini.");
  });

  it("renders empty-month message instead of the diagram when all values are zero", () => {
    const html = renderToStaticMarkup(
      createElement(MoneyFlow, {
        month: "2026-12",
        today: "2026-12-12",
        flow: {
          base: 0,
          tetap: 0,
          harian: 0,
          nabung: 0,
          jatahSisa: 0,
          lebih: 0,
        },
        harianRows: [],
        fixedBills: [],
        daysLeft: 19,
        currentDaily: 0,
        prevShortMonth: "Nov",
        comparison: [],
        transfersTotal: 0,
      }),
    );

    expect(html).toContain("Belum ada uang yang keluar bulan ini.");
    expect(html).not.toContain("<svg");
  });
});
