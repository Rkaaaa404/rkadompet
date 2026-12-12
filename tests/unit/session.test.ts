import { describe, expect, it } from "vitest";
import {
  createSessionToken,
  SESSION_TTL_MS,
  verifySessionToken,
} from "@/lib/session";

const TEST_SECRET = "0123456789abcdef0123456789abcdef";
const OTHER_SECRET = "fedcba9876543210fedcba9876543210";

function mutateCharAt(value: string, index: number): string {
  const original = value[index];
  const replacement = original === "A" ? "B" : "A";
  return value.slice(0, index) + replacement + value.slice(index + 1);
}

describe("session tokens", () => {
  it("creates and verifies a valid token", async () => {
    const now = 1_700_000_000_000;
    const token = await createSessionToken(TEST_SECRET, now);

    expect(token.split(".")).toHaveLength(2);
    await expect(verifySessionToken(token, TEST_SECRET, now)).resolves.toBe(
      true,
    );
    await expect(
      verifySessionToken(token, TEST_SECRET, now + SESSION_TTL_MS - 1),
    ).resolves.toBe(true);
  });

  it("rejects a token with any single character modified", async () => {
    const now = 1_700_000_000_000;
    const token = await createSessionToken(TEST_SECRET, now);
    const dotIndex = token.indexOf(".");

    // Mutate payload start, dot separator, signature middle, and signature last char.
    const positions = [0, dotIndex - 1, dotIndex, dotIndex + 5, token.length - 1];
    for (const index of positions) {
      const tampered = mutateCharAt(token, index);
      await expect(
        verifySessionToken(tampered, TEST_SECRET, now),
      ).resolves.toBe(false);
    }
  });

  it("rejects an expired token (now + 31 days)", async () => {
    const now = 1_700_000_000_000;
    const token = await createSessionToken(TEST_SECRET, now);
    const thirtyOneDaysMs = 31 * 24 * 60 * 60 * 1000;

    await expect(
      verifySessionToken(token, TEST_SECRET, now + thirtyOneDaysMs),
    ).resolves.toBe(false);
  });

  it("rejects garbage input without throwing", async () => {
    const now = 1_700_000_000_000;
    const garbage = [
      "",
      "garbage",
      "a.b.c",
      ".",
      "not+base64url.abc",
      "e30.AAAA",
    ];

    for (const token of garbage) {
      await expect(
        verifySessionToken(token, TEST_SECRET, now),
      ).resolves.toBe(false);
    }
  });

  it("rejects a token verified with a different secret", async () => {
    const now = 1_700_000_000_000;
    const token = await createSessionToken(TEST_SECRET, now);

    await expect(
      verifySessionToken(token, OTHER_SECRET, now),
    ).resolves.toBe(false);
  });

  it("throws a clear error when secret is missing or shorter than 32 chars", async () => {
    await expect(createSessionToken("")).rejects.toThrow(/SESSION_SECRET/);
    await expect(createSessionToken("too-short")).rejects.toThrow(
      /SESSION_SECRET/,
    );
    await expect(verifySessionToken("a.b", "short")).rejects.toThrow(
      /SESSION_SECRET/,
    );
  });
});
