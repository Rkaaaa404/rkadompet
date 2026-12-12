import Link from "next/link";
import { formatPlainIDR } from "@/components/ringkasan/format";
import type { AccountKind } from "@/lib/ledger";

export interface AccountRowItem {
  id: number;
  name: string;
  kind: AccountKind;
  balance: number;
}

export interface AccountsSectionProps {
  accounts: readonly AccountRowItem[];
  netLiquid: number;
  className?: string;
}

const KIND_LABELS: Readonly<Record<AccountKind, string>> = {
  bank: "Bank",
  ewallet: "E-wallet",
  cash: "Tunai",
  liability: "PayLater",
  investment: "Investasi · nilai pasar",
};

export function AccountsSection({
  accounts,
  netLiquid,
  className,
}: AccountsSectionProps) {
  return (
    <section
      aria-labelledby="akun-heading"
      className={`lg:rounded-2xl lg:border lg:border-rule lg:bg-card lg:p-5 ${className ?? ""}`}
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="akun-heading"
          className="font-display text-[20px] leading-tight font-extrabold tracking-[-0.02em] text-ink lg:text-[22px]"
        >
          Akun
        </h2>
        <span className="text-xs font-medium tabular-nums text-mute">
          likuid bersih {formatPlainIDR(netLiquid)}
        </span>
      </div>

      {accounts.length === 0 ? (
        <p className="rounded-xl border border-rule bg-card px-4 py-4 text-sm text-mute lg:bg-paper/60">
          Belum ada akun aktif.{" "}
          <Link
            href="/accounts/new"
            className="font-semibold text-violet underline-offset-2 hover:underline"
          >
            Tambah akun
          </Link>
        </p>
      ) : (
        <ul className="divide-y divide-rule border-t border-b border-rule lg:grid lg:grid-cols-2 lg:gap-x-6 lg:divide-y-0 lg:border-t-0 lg:border-b-0">
          {accounts.map((acc) => {
            const isNegative = acc.balance < 0;
            return (
              <li
                key={acc.id}
                className="lg:border-b lg:border-rule"
              >
                <Link
                  href={`/accounts/${acc.id}`}
                  className="flex min-h-[52px] items-center justify-between gap-3 py-2.5 transition-opacity hover:opacity-75"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-bold text-ink">
                      {acc.name}
                    </p>
                    <p className="mt-0.5 text-xs text-mute">
                      {KIND_LABELS[acc.kind]}
                    </p>
                  </div>
                  <span
                    className={`num shrink-0 text-[15px] ${
                      isNegative ? "text-jebol-ink" : "text-ink"
                    }`}
                  >
                    {formatPlainIDR(acc.balance)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
