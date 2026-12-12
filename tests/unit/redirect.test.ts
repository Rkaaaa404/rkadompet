import { describe, expect, it } from "vitest";
import { sanitizeNextPath } from "@/lib/redirect";

describe("next-path validation", () => {
  it("allows same-origin paths starting with a single slash", () => {
    expect(sanitizeNextPath("/accounts")).toBe("/accounts");
    expect(sanitizeNextPath("/accounts?tab=1")).toBe("/accounts?tab=1");
    expect(sanitizeNextPath("/")).toBe("/");
  });

  it("falls back to '/' for protocol-relative, external, javascript, and empty values", () => {
    expect(sanitizeNextPath("//evil.com")).toBe("/");
    expect(sanitizeNextPath("https://evil.com")).toBe("/");
    expect(sanitizeNextPath("javascript:x")).toBe("/");
    expect(sanitizeNextPath("/\\evil.com")).toBe("/");
    expect(sanitizeNextPath("")).toBe("/");
    expect(sanitizeNextPath(undefined)).toBe("/");
    expect(sanitizeNextPath(null)).toBe("/");
    expect(sanitizeNextPath("/login")).toBe("/");
  });
});
