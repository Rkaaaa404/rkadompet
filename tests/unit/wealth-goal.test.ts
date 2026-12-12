import { describe, expect, it } from "vitest";
import { WEALTH_LEVELS, wealthGoal } from "@/lib/ledger";

describe("wealthGoal", () => {
  it("computes level, targets, 3-month growth, and ETA for 6.679.000 in 2026-12", () => {
    const history = [
      { month: "2026-08", value: 4_500_000 },
      { month: "2026-09", value: 5_200_000 },
      { month: "2026-10", value: 5_900_000 },
      { month: "2026-11", value: 6_300_000 },
      { month: "2026-12", value: 6_679_000 },
    ];

    const result = wealthGoal(6_679_000, history, "2026-12");

    expect(result.level).toBe(3);
    expect(result.previousTarget).toBe(5_000_000);
    expect(result.nextTarget).toBe(10_000_000);
    expect(result.monthlyGrowth).toBe(493_000);
    expect(result.etaMonths).toBe(7);
    expect(result.etaMonth).toBe("2027-07");
    expect(result.milestones).toEqual([
      { month: "2026-09", threshold: 5_000_000 },
    ]);
  });

  it("returns null ETA when monthly growth is zero or negative", () => {
    const flatHistory = [
      { month: "2026-09", value: 6_679_000 },
      { month: "2026-12", value: 6_679_000 },
    ];
    const flat = wealthGoal(6_679_000, flatHistory, "2026-12");
    expect(flat.monthlyGrowth).toBe(0);
    expect(flat.etaMonths).toBeNull();
    expect(flat.etaMonth).toBeNull();

    const decliningHistory = [
      { month: "2026-09", value: 7_500_000 },
      { month: "2026-12", value: 6_679_000 },
    ];
    const declining = wealthGoal(6_679_000, decliningHistory, "2026-12");
    expect(declining.monthlyGrowth).toBe(Math.floor((6_679_000 - 7_500_000) / 3));
    expect(declining.monthlyGrowth).toBeLessThan(0);
    expect(declining.etaMonths).toBeNull();
    expect(declining.etaMonth).toBeNull();
  });

  it("returns null growth and ETA when there is no history 3 months back", () => {
    const shortHistory = [
      { month: "2026-10", value: 5_000_000 },
      { month: "2026-11", value: 5_800_000 },
      { month: "2026-12", value: 6_679_000 },
    ];

    const result = wealthGoal(6_679_000, shortHistory, "2026-12");
    expect(result.monthlyGrowth).toBeNull();
    expect(result.etaMonths).toBeNull();
    expect(result.etaMonth).toBeNull();
  });

  it("returns null nextTarget and null ETA when current is above 100jt", () => {
    const history = [
      { month: "2026-09", value: 98_000_000 },
      { month: "2026-12", value: 112_000_000 },
    ];

    const result = wealthGoal(112_000_000, history, "2026-12");
    expect(result.level).toBe(WEALTH_LEVELS.length);
    expect(result.previousTarget).toBe(100_000_000);
    expect(result.nextTarget).toBeNull();
    expect(result.monthlyGrowth).toBe(Math.floor((112_000_000 - 98_000_000) / 3));
    expect(result.etaMonths).toBeNull();
    expect(result.etaMonth).toBeNull();
    expect(result.milestones).toEqual([
      { month: "2026-12", threshold: 100_000_000 },
    ]);
  });

  it("lists both crossings when history crosses 5jt, dips below, and crosses again", () => {
    const history = [
      { month: "2026-08", value: 4_800_000 },
      { month: "2026-09", value: 5_200_000 },
      { month: "2026-10", value: 4_700_000 },
      { month: "2026-11", value: 5_400_000 },
      { month: "2026-12", value: 5_900_000 },
    ];

    const result = wealthGoal(5_900_000, history, "2026-12");
    expect(result.milestones).toEqual([
      { month: "2026-09", threshold: 5_000_000 },
      { month: "2026-11", threshold: 5_000_000 },
    ]);
  });

  it("returns level 0, previousTarget 0, and nextTarget 1jt when current is below 1jt", () => {
    const history = [
      { month: "2026-09", value: 200_000 },
      { month: "2026-12", value: 650_000 },
    ];

    const result = wealthGoal(650_000, history, "2026-12");
    expect(result.level).toBe(0);
    expect(result.previousTarget).toBe(0);
    expect(result.nextTarget).toBe(1_000_000);
    expect(result.monthlyGrowth).toBe(150_000);
    expect(result.etaMonths).toBe(3);
    expect(result.etaMonth).toBe("2027-03");
    expect(result.milestones).toEqual([]);
  });

  it("handles negative current net worth cleanly", () => {
    const result = wealthGoal(-250_000, [], "2026-12");
    expect(result.level).toBe(0);
    expect(result.previousTarget).toBe(0);
    expect(result.nextTarget).toBe(1_000_000);
    expect(result.monthlyGrowth).toBeNull();
    expect(result.etaMonths).toBeNull();
    expect(result.etaMonth).toBeNull();
    expect(result.milestones).toEqual([]);
  });
});
