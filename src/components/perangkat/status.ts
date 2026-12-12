import { shortMonthNameId } from "@/components/ringkasan/format";
import type { DeviceStatusValue } from "@/lib/services/devices";

export const DEVICE_STATUS_CHIP: Record<
  DeviceStatusValue,
  { label: string; className: string }
> = {
  in_use: {
    label: "Dipakai",
    className: "bg-hemat-tint text-hemat-ink",
  },
  stored: {
    label: "Disimpan",
    className: "bg-slate-tint text-slate",
  },
  lent: {
    label: "Dipinjamkan",
    className: "bg-sun-tint text-sun-ink",
  },
  lost: {
    label: "Hilang",
    className: "border border-rule bg-paper text-mute",
  },
  sold: {
    label: "Terjual",
    className: "border border-rule bg-paper text-mute",
  },
};

export function formatShortDateId(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr;
  }
  const day = Number(dateStr.slice(8, 10));
  const month = dateStr.slice(0, 7);
  return `${day} ${shortMonthNameId(month)}`;
}

const MS_PER_DAY = 86_400_000;

export function daysSinceDate(
  dateStr: string | null,
  today: string,
): number | null {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return null;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) {
    return null;
  }
  const todayMs = Date.UTC(
    Number(today.slice(0, 4)),
    Number(today.slice(5, 7)) - 1,
    Number(today.slice(8, 10)),
  );
  const seenMs = Date.UTC(
    Number(dateStr.slice(0, 4)),
    Number(dateStr.slice(5, 7)) - 1,
    Number(dateStr.slice(8, 10)),
  );
  return Math.max(0, Math.floor((todayMs - seenMs) / MS_PER_DAY));
}
