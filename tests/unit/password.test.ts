import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/password";

describe("password hashing", () => {
  it("verifies a valid password round trip and contains no '$'", async () => {
    const hash = await hashPassword("my-secret-password-123");

    expect(hash.startsWith("scrypt:")).toBe(true);
    expect(hash).not.toContain("$");
    expect(await verifyPassword("my-secret-password-123", hash)).toBe(true);
  });

  it("uses unique random salts per hash", async () => {
    const hashA = await hashPassword("same-password");
    const hashB = await hashPassword("same-password");

    expect(hashA).not.toBe(hashB);
    expect(await verifyPassword("same-password", hashA)).toBe(true);
    expect(await verifyPassword("same-password", hashB)).toBe(true);
  });

  it("returns false for a wrong password", async () => {
    const hash = await hashPassword("correct-password");

    expect(await verifyPassword("wrong-password", hash)).toBe(false);
    expect(await verifyPassword("", hash)).toBe(false);
  });

  it("returns false without throwing on malformed stored values", async () => {
    const malformed = [
      "",
      "scrypt:x",
      "bcrypt:a:b",
      "scrypt::",
      "scrypt:not-base64!:also-bad!",
      "scrypt:YWJj:ZGVm",
      "scrypt:a:b:c",
    ];

    for (const stored of malformed) {
      await expect(verifyPassword("any-password", stored)).resolves.toBe(false);
    }
  });
});
