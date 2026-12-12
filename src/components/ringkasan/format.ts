const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

const SHORT_MONTH_NAMES_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

const FULL_DAY_NAMES_ID = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
] as const;

export function monthNameId(month: string): string {
  const idx = Number(month.slice(5, 7)) - 1;
  return MONTH_NAMES_ID[idx] ?? month;
}

export function shortMonthNameId(month: string): string {
  const idx = Number(month.slice(5, 7)) - 1;
  return SHORT_MONTH_NAMES_ID[idx] ?? month;
}

export function shortMonthYearId(month: string): string {
  const year = month.slice(0, 4);
  return `${shortMonthNameId(month)} ${year}`;
}

export function dayNumberOf(dateStr: string): number {
  return Number(dateStr.slice(8, 10));
}

export function dayOfWeekUtc(dateStr: string): number {
  const year = Number(dateStr.slice(0, 4));
  const monthIdx = Number(dateStr.slice(5, 7)) - 1;
  const day = Number(dateStr.slice(8, 10));
  return new Date(Date.UTC(year, monthIdx, day)).getUTCDay();
}

export function fullDayNameId(dateStr: string): string {
  return FULL_DAY_NAMES_ID[dayOfWeekUtc(dateStr)] ?? "";
}

export function formatDayHeadingId(dateStr: string): string {
  const dayName = fullDayNameId(dateStr);
  const day = dayNumberOf(dateStr);
  const monthName = monthNameId(dateStr.slice(0, 7));
  return `${dayName}, ${day} ${monthName}`;
}

export function formatPlainIDR(n: number): string {
  const truncated = Math.trunc(n);
  const isNegative = truncated < 0;
  const digits = Math.abs(truncated)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return isNegative ? `−${digits}` : digits;
}

export function formatAbsPlainIDR(n: number): string {
  return Math.abs(Math.trunc(n))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}
