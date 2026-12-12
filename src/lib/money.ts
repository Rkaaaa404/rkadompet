const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;

export function formatIDR(n: number): string {
  const truncated = Math.trunc(n);
  const isNegative = truncated < 0;
  const digits = Math.abs(truncated).toString();
  const formatted = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return isNegative ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function formatSignedIDR(n: number): string {
  const truncated = Math.trunc(n);
  return truncated > 0 ? `+${formatIDR(truncated)}` : formatIDR(truncated);
}

export function formatRb(n: number): string {
  const truncated = Math.trunc(n);
  if (truncated === 0) {
    return "0";
  }
  const sign = truncated < 0 ? "-" : "";
  const abs = Math.abs(truncated);
  if (abs < 1_000_000) {
    const thousands = Math.trunc(abs / 1_000);
    return `${sign}${thousands}rb`;
  }
  const millions = Math.trunc(abs / 1_000_000);
  const tenths = Math.trunc((abs % 1_000_000) / 100_000);
  if (tenths === 0) {
    return `${sign}${millions}jt`;
  }
  return `${sign}${millions},${tenths}jt`;
}

export function formatGainPct(gain: number, cost: number): string | null {
  if (cost <= 0) {
    return null;
  }
  const pct = (gain / cost) * 100;
  const rounded = Math.round(pct * 10) / 10;
  const absStr = Number.isInteger(rounded)
    ? String(Math.abs(rounded))
    : Math.abs(rounded).toFixed(1).replace(".", ",");
  const sign = rounded > 0 ? "+" : rounded < 0 ? "-" : "";
  return `${sign}${absStr}%`;
}

export function todayJakarta(now: Date = new Date()): string {
  const jakarta = new Date(now.getTime() + JAKARTA_OFFSET_MS);
  const year = jakarta.getUTCFullYear();
  const month = String(jakarta.getUTCMonth() + 1).padStart(2, "0");
  const day = String(jakarta.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function monthOf(date: string): string {
  return date.slice(0, 7);
}

const SUFFIX_MULTIPLIERS: Record<string, number> = {
  k: 1_000,
  rb: 1_000,
  ribu: 1_000,
  jt: 1_000_000,
  juta: 1_000_000,
};

export function parseAmount(input: string): number | null {
  const stripped = input.trim().replace(/^rp\s*/i, "").trim();
  if (!stripped) {
    return null;
  }

  const suffixMatch = /^([0-9.,]+)\s*(k|rb|ribu|jt|juta)$/i.exec(stripped);
  if (suffixMatch) {
    const [, numPart, rawSuffix] = suffixMatch;
    if (!/^\d+([.,]\d+)?$/.test(numPart)) {
      return null;
    }
    const multiplier = SUFFIX_MULTIPLIERS[rawSuffix.toLowerCase()];
    const numeric = Number(numPart.replace(",", "."));
    if (!Number.isFinite(numeric)) {
      return null;
    }
    const result = Math.round(numeric * multiplier);
    return Number.isSafeInteger(result) && result > 0 ? result : null;
  }

  if (/^\d+$/.test(stripped)) {
    const result = Number(stripped);
    return Number.isSafeInteger(result) && result > 0 ? result : null;
  }

  if (
    /^\d{1,3}(\.\d{3})+$/.test(stripped) ||
    /^\d{1,3}(,\d{3})+$/.test(stripped)
  ) {
    const result = Number(stripped.replace(/[.,]/g, ""));
    return Number.isSafeInteger(result) && result > 0 ? result : null;
  }

  return null;
}
