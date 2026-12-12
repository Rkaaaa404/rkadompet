export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_STORE_KEYS = 1000;

interface RateLimitEntry {
  count: number;
  windowStart: number;
}

const attempts = new Map<string, RateLimitEntry>();

function pruneExpired(now: number): void {
  for (const [key, entry] of attempts) {
    if (now - entry.windowStart >= LOGIN_WINDOW_MS) {
      attempts.delete(key);
    }
  }
}

export function getClientIp(headers: {
  get(name: string): string | null;
}): string {
  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp) {
    return cfIp;
  }

  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) {
      return first;
    }
  }

  return "unknown";
}

export function checkLoginAllowed(ip: string, now = Date.now()): boolean {
  const entry = attempts.get(ip);
  if (!entry) {
    return true;
  }

  if (now - entry.windowStart >= LOGIN_WINDOW_MS) {
    attempts.delete(ip);
    return true;
  }

  return entry.count < LOGIN_MAX_FAILURES;
}

export function recordLoginFailure(ip: string, now = Date.now()): void {
  if (attempts.size >= MAX_STORE_KEYS) {
    pruneExpired(now);
    while (attempts.size >= MAX_STORE_KEYS) {
      const oldestKey = attempts.keys().next().value;
      if (oldestKey === undefined) {
        break;
      }
      attempts.delete(oldestKey);
    }
  }

  const entry = attempts.get(ip);
  if (!entry || now - entry.windowStart >= LOGIN_WINDOW_MS) {
    attempts.set(ip, { count: 1, windowStart: now });
    return;
  }

  entry.count += 1;
}

export function recordLoginSuccess(ip: string): void {
  attempts.delete(ip);
}

export function resetLoginRateLimit(): void {
  attempts.clear();
}

export function getLoginRateLimitSize(): number {
  return attempts.size;
}
