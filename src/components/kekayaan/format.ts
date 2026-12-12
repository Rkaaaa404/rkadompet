import {
  dayNumberOf,
  formatPlainIDR,
  shortMonthNameId,
} from "@/components/ringkasan/format";

const MS_PER_DAY = 86_400_000;

export function formatFullShortDateId(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr;
  }
  const day = dayNumberOf(dateStr);
  const monthName = shortMonthNameId(dateStr.slice(0, 7));
  const year = dateStr.slice(0, 4);
  return `${day} ${monthName} ${year}`;
}

export function formatDayMonthId(dateStr: string, referenceYear?: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr;
  }
  const day = dayNumberOf(dateStr);
  const monthName = shortMonthNameId(dateStr.slice(0, 7));
  const year = dateStr.slice(0, 4);
  if (referenceYear !== undefined && year !== referenceYear) {
    return `${day} ${monthName} ${year}`;
  }
  return `${day} ${monthName}`;
}

export function formatHeroIDR(amount: number): string {
  const truncated = Math.trunc(amount);
  if (truncated < 0) {
    return `−Rp ${formatPlainIDR(-truncated)}`;
  }
  return `Rp ${formatPlainIDR(truncated)}`;
}

export function formatSignedPlainIDR(amount: number): string {
  const truncated = Math.trunc(amount);
  if (truncated > 0) {
    return `+${formatPlainIDR(truncated)}`;
  }
  return formatPlainIDR(truncated);
}

function parseUtcDateMs(dateStr: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return null;
  }
  const year = Number(dateStr.slice(0, 4));
  const month = Number(dateStr.slice(5, 7));
  const day = Number(dateStr.slice(8, 10));
  return Date.UTC(year, month - 1, day);
}

export function daysBetweenCalendarDates(
  fromDate: string,
  toDate: string,
): number | null {
  const fromMs = parseUtcDateMs(fromDate);
  const toMs = parseUtcDateMs(toDate);
  if (fromMs === null || toMs === null) {
    return null;
  }
  return Math.floor((toMs - fromMs) / MS_PER_DAY);
}
