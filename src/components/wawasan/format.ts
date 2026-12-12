export const MINUS = "\u2212";
const TIMES = "\u00d7";
const EN_DASH = "\u2013";

export const DAY_NAMES_ID = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
] as const;

export const DAY_ABBR_ID = [
  "MIN",
  "SEN",
  "SEL",
  "RAB",
  "KAM",
  "JUM",
  "SAB",
] as const;

/** 17 -> "1,7×" */
export function formatRatio(tenths: number): string {
  return `${Math.floor(tenths / 10)},${tenths % 10}${TIMES}`;
}

/** (12, "Nov") -> "1–12 Nov" */
export function formatDayRange(lastDay: number, shortMonth: string): string {
  return `1${EN_DASH}${lastDay} ${shortMonth}`;
}

export function linkHref(month: string, lihat: "kategori" | "kelompok") {
  return lihat === "kelompok"
    ? `/insights?m=${month}&lihat=kelompok`
    : `/insights?m=${month}`;
}
