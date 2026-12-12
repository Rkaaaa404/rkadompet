import { beforeEach, describe, expect, it } from "vitest";
import {
  checkLoginAllowed,
  getClientIp,
  getLoginRateLimitSize,
  LOGIN_WINDOW_MS,
  recordLoginFailure,
  recordLoginSuccess,
  resetLoginRateLimit,
} from "@/lib/rate-limit";

describe("login rate limiter", () => {
  beforeEach(() => {
    resetLoginRateLimit();
  });

  it("blocks the 6th attempt within 15 minutes and allows again after the window", () => {
    const ip = "203.0.113.10";
    const start = 1_700_000_000_000;

    for (let i = 0; i < 5; i += 1) {
      expect(checkLoginAllowed(ip, start + i * 1000)).toBe(true);
      recordLoginFailure(ip, start + i * 1000);
    }

    // 6th attempt within the 15-minute window is blocked.
    expect(checkLoginAllowed(ip, start + 10_000)).toBe(false);
    expect(checkLoginAllowed(ip, start + LOGIN_WINDOW_MS - 1)).toBe(false);

    // Allowed again once the 15-minute window expires.
    expect(checkLoginAllowed(ip, start + LOGIN_WINDOW_MS)).toBe(true);
  });

  it("clears failures for an IP after a successful login", () => {
    const ip = "203.0.113.11";
    const start = 1_700_000_000_000;

    for (let i = 0; i < 5; i += 1) {
      recordLoginFailure(ip, start + i * 1000);
    }
    expect(checkLoginAllowed(ip, start + 10_000)).toBe(false);

    recordLoginSuccess(ip);
    expect(checkLoginAllowed(ip, start + 11_000)).toBe(true);
  });

  it("extracts client IP from cf-connecting-ip, then x-forwarded-for, else unknown", () => {
    const both = new Headers({
      "cf-connecting-ip": "198.51.100.1",
      "x-forwarded-for": "203.0.113.2, 10.0.0.1",
    });
    expect(getClientIp(both)).toBe("198.51.100.1");

    const xffOnly = new Headers({
      "x-forwarded-for": "203.0.113.2, 10.0.0.1",
    });
    expect(getClientIp(xffOnly)).toBe("203.0.113.2");

    expect(getClientIp(new Headers())).toBe("unknown");
  });

  it("drops expired entries to keep the map bounded past 1000 keys", () => {
    const start = 1_700_000_000_000;
    for (let i = 0; i < 1005; i += 1) {
      recordLoginFailure(`198.51.100.${i}`, start);
    }
    expect(getLoginRateLimitSize()).toBeLessThanOrEqual(1000);

    // After the window expires, recording a new failure prunes expired entries.
    recordLoginFailure("203.0.113.99", start + LOGIN_WINDOW_MS + 1);
    expect(getLoginRateLimitSize()).toBe(1);
  });
});
