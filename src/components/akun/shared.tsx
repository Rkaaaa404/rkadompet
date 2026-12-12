import type { AccountKind } from "@/lib/ledger";
import { formatGainPct, formatIDR } from "@/lib/money";

export interface AccountKindStyle {
  label: string;
  chipClass: string;
  pickerSelectedClass: string;
  dotClass: string;
}

export const ACCOUNT_KIND_STYLES: Record<AccountKind, AccountKindStyle> = {
  bank: {
    label: "Bank",
    chipClass: "bg-slate-tint text-slate",
    pickerSelectedClass: "border-slate bg-slate-tint text-slate",
    dotClass: "bg-slate",
  },
  ewallet: {
    label: "E-wallet",
    chipClass: "bg-hemat-tint text-hemat-ink",
    pickerSelectedClass: "border-hemat bg-hemat-tint text-hemat-ink",
    dotClass: "bg-hemat",
  },
  cash: {
    label: "Tunai",
    chipClass: "border border-rule bg-paper text-mute",
    pickerSelectedClass: "border-ink bg-paper text-ink",
    dotClass: "bg-mute",
  },
  liability: {
    label: "PayLater / Utang",
    chipClass: "bg-jebol/10 text-jebol-ink",
    pickerSelectedClass: "border-jebol bg-jebol/10 text-jebol-ink",
    dotClass: "bg-jebol",
  },
  investment: {
    label: "Investasi",
    chipClass: "bg-violet-tint text-violet",
    pickerSelectedClass: "border-violet bg-violet-tint text-violet",
    dotClass: "bg-violet",
  },
};

export const FORM_LABEL_CLASS = "text-[13px] font-medium text-mute";

export const FORM_INPUT_CLASS =
  "min-h-11 w-full rounded-xl border border-rule bg-card px-3 text-[15px] text-ink placeholder:text-faint transition-colors focus:outline-2 focus:outline-violet focus:outline-offset-1";

export const FORM_ERROR_CLASS =
  "rounded-xl border border-jebol/25 bg-jebol/10 px-3.5 py-2.5 text-[13px] font-medium text-jebol-ink";

export const FORM_SUCCESS_CLASS =
  "rounded-xl border border-hemat/25 bg-hemat-tint/50 px-3.5 py-2.5 text-[13px] font-medium text-hemat-ink";

export const BTN_PRIMARY_CLASS =
  "inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet px-4 text-sm font-semibold text-on-violet transition-colors hover:bg-violet/90 disabled:cursor-wait disabled:opacity-60";

export const BTN_SECONDARY_CLASS =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-rule bg-card px-4 text-sm font-semibold text-ink transition-colors hover:bg-paper disabled:opacity-60";

export const BTN_DESTRUCTIVE_CLASS =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-jebol bg-card px-4 text-sm font-semibold text-jebol-ink transition-colors hover:bg-jebol/10 disabled:opacity-60";

export const BTN_DESTRUCTIVE_CONFIRM_CLASS =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-jebol px-4 text-sm font-semibold text-card transition-colors hover:bg-jebol/90 disabled:cursor-wait disabled:opacity-60";

export function KindChip({ kind }: { kind: AccountKind }) {
  const style = ACCOUNT_KIND_STYLES[kind] ?? ACCOUNT_KIND_STYLES.cash;
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold leading-snug ${style.chipClass}`}
    >
      {style.label}
    </span>
  );
}

export function formatGainAmount(gain: number): string {
  const truncated = Math.trunc(gain);
  if (truncated > 0) {
    return `+${formatIDR(truncated)}`;
  }
  if (truncated < 0) {
    return `−${formatIDR(Math.abs(truncated))}`;
  }
  return formatIDR(0);
}

export function GainChip({ gain, cost }: { gain: number; cost: number }) {
  const pct = formatGainPct(gain, cost);
  const isNegative = gain < 0;
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold tabular-nums leading-snug ${
        isNegative
          ? "bg-jebol/10 text-jebol-ink"
          : "bg-hemat-tint text-hemat-ink"
      }`}
    >
      {formatGainAmount(gain)}
      {pct ? ` (${pct})` : ""}
    </span>
  );
}

export function PlusIcon({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M10 4.5v11" />
      <path d="M4.5 10h11" />
    </svg>
  );
}

export function ArrowLeftIcon({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M15.5 10h-11" />
      <path d="M9.5 5.5L4.5 10l5 4.5" />
    </svg>
  );
}

export function ArrowRightIcon({ className = "h-3 w-3 shrink-0" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 8h10" />
      <path d="M9.5 4.5L13 8l-3.5 3.5" />
    </svg>
  );
}

export function TransferArrowsIcon({ className = "h-3.5 w-3.5 shrink-0" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M2.5 5.5h11" />
      <path d="M10.5 3l3 2.5-3 2.5" />
      <path d="M13.5 10.5h-11" />
      <path d="M5.5 8l-3 2.5 3 2.5" />
    </svg>
  );
}

export function CheckIcon({ className = "h-3.5 w-3.5 shrink-0" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3.5 8.5L6.5 11.5L12.5 4.5" />
    </svg>
  );
}
