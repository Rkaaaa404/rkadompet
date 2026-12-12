import Link from "next/link";
import { Suspense } from "react";
import { GainChip, KindChip, PlusIcon } from "@/components/akun/shared";
import { Coin } from "@/components/brand/coin";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { balances, investedCost, investmentValue } from "@/lib/ledger";
import { formatIDR } from "@/lib/money";
import { listAccounts } from "@/lib/services/accounts";
import { loadLedger } from "@/lib/services/ledger-data";

async function AccountsContent() {
  await requireSession();

  const allAccounts = listAccounts(db);
  const ledger = loadLedger(db);
  const currentBalances = balances(ledger.accounts, ledger.txns);
  const ledgerAccountMap = new Map(ledger.accounts.map((a) => [a.id, a]));

  const activeAccounts = allAccounts.filter((a) => a.active);
  const liquidAccounts = activeAccounts.filter((a) => a.kind !== "investment");
  const investmentAccounts = activeAccounts.filter(
    (a) => a.kind === "investment",
  );
  const inactiveAccounts = allAccounts.filter((a) => !a.active);

  const hasBothActiveGroups =
    liquidAccounts.length > 0 && investmentAccounts.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-[28px] leading-tight font-extrabold tracking-[-0.02em] text-ink lg:text-[32px]">
          Akun
        </h1>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-mute">
            {activeAccounts.length} akun aktif
          </p>
          <Link
            href="/accounts/new"
            className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-violet px-4 text-sm font-semibold text-on-violet transition-colors hover:bg-violet/90 sm:w-auto"
          >
            <PlusIcon className="h-4 w-4 shrink-0" />
            <span>Tambah akun</span>
          </Link>
        </div>
      </header>

      {allAccounts.length === 0 ? (
        <section className="mx-auto w-full max-w-md rounded-2xl border border-rule bg-card p-8 text-center lg:mt-6">
          <Coin size={52} edge="ink" mark="check" className="mx-auto" />
          <p className="mt-4 text-sm leading-relaxed text-mute">
            Belum ada akun. Tambahkan bank, e-wallet, dompet tunai, paylater,
            atau akun investasi pertamamu.
          </p>
          <Link
            href="/accounts/new"
            className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-violet px-5 text-sm font-semibold text-on-violet transition-colors hover:bg-violet/90 sm:w-auto"
          >
            <PlusIcon className="h-4 w-4 shrink-0" />
            <span>Tambah akun</span>
          </Link>
        </section>
      ) : (
        <div className="flex flex-col gap-6">
          {liquidAccounts.length > 0 || investmentAccounts.length > 0 ? (
            <div
              className={`flex flex-col gap-6 ${
                hasBothActiveGroups
                  ? "lg:grid lg:grid-cols-2 lg:items-start lg:gap-6"
                  : ""
              }`}
            >
              {liquidAccounts.length > 0 ? (
                <section
                  aria-labelledby="accounts-liquid-heading"
                  className="flex min-w-0 flex-col gap-3"
                >
                  <h2
                    id="accounts-liquid-heading"
                    className="font-display text-[20px] leading-tight font-extrabold tracking-[-0.02em] text-ink"
                  >
                    Likuid
                  </h2>
                  <div className="overflow-hidden rounded-2xl border border-rule bg-card divide-y divide-rule">
                    {liquidAccounts.map((acc) => {
                      const bal = currentBalances.get(acc.id) ?? 0;
                      return (
                        <Link
                          key={acc.id}
                          href={`/accounts/${acc.id}`}
                          className="flex min-h-[68px] items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-paper/60"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-[15px] font-semibold text-ink">
                              {acc.name}
                            </p>
                            <div className="mt-1.5">
                              <KindChip kind={acc.kind} />
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <p
                              className={`num text-[15px] leading-snug ${
                                bal < 0 ? "text-jebol-ink" : "text-ink"
                              }`}
                            >
                              {formatIDR(bal)}
                            </p>
                            <p className="mt-0.5 text-xs text-mute">
                              Detail &amp; rekonsiliasi
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              ) : null}

              {investmentAccounts.length > 0 ? (
                <section
                  aria-labelledby="accounts-investment-heading"
                  className="flex min-w-0 flex-col gap-3"
                >
                  <h2
                    id="accounts-investment-heading"
                    className="font-display text-[20px] leading-tight font-extrabold tracking-[-0.02em] text-ink"
                  >
                    Investasi
                  </h2>
                  <div className="overflow-hidden rounded-2xl border border-rule bg-card divide-y divide-rule">
                    {investmentAccounts.map((acc) => {
                      const ledgerAcc = ledgerAccountMap.get(acc.id);
                      const marketVal = ledgerAcc
                        ? investmentValue(
                            ledgerAcc,
                            ledger.txns,
                            ledger.valuations,
                          )
                        : acc.openingBalance;
                      const cost = ledgerAcc
                        ? investedCost(ledgerAcc, ledger.txns)
                        : acc.openingBalance;
                      const gain = marketVal - cost;

                      return (
                        <Link
                          key={acc.id}
                          href={`/accounts/${acc.id}`}
                          className="flex min-h-[76px] items-start justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-paper/60"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-[15px] font-semibold text-ink">
                              {acc.name}
                            </p>
                            <div className="mt-1.5">
                              <KindChip kind={acc.kind} />
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="num text-[15px] leading-snug text-ink">
                              {formatIDR(marketVal)}
                            </p>
                            <p className="mt-0.5 text-xs tabular-nums text-mute">
                              modal {formatIDR(cost)}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center justify-end gap-1.5">
                              <GainChip gain={gain} cost={cost} />
                              <span className="text-[11px] text-mute">
                                belum terealisasi
                              </span>
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              ) : null}
            </div>
          ) : null}

          {inactiveAccounts.length > 0 ? (
            <section
              aria-labelledby="accounts-inactive-heading"
              className="flex flex-col gap-3"
            >
              <h2
                id="accounts-inactive-heading"
                className="font-display text-[20px] leading-tight font-extrabold tracking-[-0.02em] text-ink"
              >
                Nonaktif
              </h2>
              <div className="overflow-hidden rounded-2xl border border-rule bg-card divide-y divide-rule">
                {inactiveAccounts.map((acc) => {
                  const ledgerAcc = ledgerAccountMap.get(acc.id);
                  const bal =
                    acc.kind === "investment" && ledgerAcc
                      ? investmentValue(
                          ledgerAcc,
                          ledger.txns,
                          ledger.valuations,
                        )
                      : (currentBalances.get(acc.id) ?? 0);
                  return (
                    <Link
                      key={acc.id}
                      href={`/accounts/${acc.id}`}
                      className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-3 text-mute transition-colors hover:bg-paper/60"
                    >
                      <span className="truncate text-sm font-semibold text-mute">
                        {acc.name}
                      </span>
                      <span className="num shrink-0 text-[15px] text-mute">
                        {formatIDR(bal)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}

export default function AccountsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-mute">
          Memuat daftar akun...
        </div>
      }
    >
      <AccountsContent />
    </Suspense>
  );
}
