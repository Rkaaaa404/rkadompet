import { describe, expect, it } from "vitest";
import {
  parseThemeChoice,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
} from "@/lib/theme";

describe("theme helpers", () => {
  it("parses valid theme choices and falls back to auto", () => {
    expect(parseThemeChoice("light")).toBe("light");
    expect(parseThemeChoice("dark")).toBe("dark");
    expect(parseThemeChoice("auto")).toBe("auto");
    expect(parseThemeChoice("")).toBe("auto");
    expect(parseThemeChoice("system")).toBe("auto");
    expect(parseThemeChoice("DARK")).toBe("auto");
    expect(parseThemeChoice(null)).toBe("auto");
    expect(parseThemeChoice(undefined)).toBe("auto");
    expect(parseThemeChoice(123)).toBe("auto");
    expect(parseThemeChoice({})).toBe("auto");
  });

  it("includes the storage key in the inline init script", () => {
    expect(THEME_INIT_SCRIPT).toContain(THEME_STORAGE_KEY);
    expect(THEME_INIT_SCRIPT).toContain("dataset.theme");
  });
});
