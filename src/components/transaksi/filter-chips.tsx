import Link from "next/link";
import {
  buildTransactionsHref,
  type TransactionFilter,
} from "@/lib/transaction-filters";

export interface AccountOption {
  id: number;
  name: string;
}

export interface FilterChipsProps {
  month: string;
  activeFilter: TransactionFilter;
  accountId?: number;
  accounts: readonly AccountOption[];
}

const MAIN_CHIPS: readonly {
  value: TransactionFilter;
  label: string;
  dotClass?: string;
}[] = [
  { value: "all", label: "Semua" },
  { value: "harian", label: "Harian", dotClass: "bg-violet" },
  { value: "tetap", label: "Tetap", dotClass: "bg-slate" },
  { value: "masuk", label: "Masuk", dotClass: "bg-hemat" },
  { value: "transfer", label: "Transfer", dotClass: "bg-faint" },
  { value: "belum", label: "Belum dicap" },
];

export function FilterChips({
  month,
  activeFilter,
  accountId,
  accounts,
}: FilterChipsProps) {
  return (
    <div className="flex flex-col gap-2">
      <nav
        aria-label="Filter jenis transaksi"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0"
      >
        {MAIN_CHIPS.map((chip) => {
          const active = activeFilter === chip.value;
          return (
            <Link
              key={chip.value}
              href={buildTransactionsHref({
                month,
                filter: chip.value,
                accountId,
              })}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-bold transition-colors ${
                active
                  ? "border-ink bg-ink text-paper"
                  : "border-rule bg-card text-ink hover:border-faint"
              }`}
            >
              {chip.dotClass ? (
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 shrink-0 rounded-full ${chip.dotClass}`}
                />
              ) : null}
              <span>{chip.label}</span>
            </Link>
          );
        })}
      </nav>

      {accounts.length > 0 ? (
        <nav
          aria-label="Filter akun"
          className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0"
        >
          <Link
            href={buildTransactionsHref({
              month,
              filter: activeFilter,
            })}
            aria-current={accountId === undefined ? "page" : undefined}
            className={`inline-flex min-h-8 shrink-0 items-center rounded-full border px-3 text-xs font-semibold transition-colors ${
              accountId === undefined
                ? "border-ink bg-ink text-paper"
                : "border-rule bg-card text-mute hover:border-faint hover:text-ink"
            }`}
          >
            Semua akun
          </Link>
          {accounts.map((acc) => {
            const active = accountId === acc.id;
            return (
              <Link
                key={acc.id}
                href={buildTransactionsHref({
                  month,
                  filter: activeFilter,
                  accountId: acc.id,
                })}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-8 shrink-0 items-center rounded-full border px-3 text-xs font-semibold transition-colors ${
                  active
                    ? "border-ink bg-ink text-paper"
                    : "border-rule bg-card text-mute hover:border-faint hover:text-ink"
                }`}
              >
                {acc.name}
              </Link>
            );
          })}
        </nav>
      ) : null}
    </div>
  );
}
