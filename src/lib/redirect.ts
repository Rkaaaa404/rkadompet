const FALLBACK_PATH = "/";

export function sanitizeNextPath(raw: string | null | undefined): string {
  if (typeof raw !== "string" || raw.length === 0) {
    return FALLBACK_PATH;
  }

  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) {
    return FALLBACK_PATH;
  }

  if (/[\u0000-\u001F\u007F]/.test(raw)) {
    return FALLBACK_PATH;
  }

  try {
    const parsed = new URL(raw, "http://localhost");
    if (parsed.origin !== "http://localhost") {
      return FALLBACK_PATH;
    }
    if (parsed.pathname === "/login") {
      return FALLBACK_PATH;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return FALLBACK_PATH;
  }
}
