import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AccountForm } from "@/components/account-form";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  GainChip,
  KindChip,
  TransferArrowsIcon,
} from "@/components/akun/shared";
import { InvestmentValuationSection } from "@/components/investment-valuation-section";
import { ReconcileBox } from "@/components/reconcile-box";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { formatDateId } from "@/lib/dates";
import { balanceOf, investedCost, investmentValue } from "@/lib/ledger";
import { formatIDR, todayJakarta } from "@/lib/money";
import { formatAliases, getAccountById } from "@/lib/services/accounts";
import { listSnapshots } from "@/lib/services/investments";
import { loadLedger } from "@/lib/services/ledger-data";
import { listTransactions } from "@/lib/services/transactions";

interface AccountDetailPageProps {
  params: Promise<{ id: string }>;
}

async function AccountDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireSession();

  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    notFound();
  }

  const account = getAccountById(db, id);
  if (!account) {
    notFound();
  }

  const ledger = loadLedger(db);
  const ledgerAccount = ledger.accounts.find((a) => a.id === account.id);
  const isInvestment = account.kind === "investment";
  const isLiability = account.kind === "liability";

  const currentBalance = ledgerAccount
    ? isInvestment
      ? investmentValue(ledgerAccount, ledger.txns, ledger.valuations)
      : balanceOf(ledgerAccount, ledger.txns)
    : account.openingBalance;

  const cost =
    isInvestment && ledgerAccount
      ? investedCost(ledgerAccount, ledger.txns)
      : account.openingBalance;
  const gain = isInvestment ? currentBalance - cost : 0;
  const snapshots = isInvestment ? listSnapshots(db, account.id) : [];

  const fixedCategoryIds = new Set<number>();
  for (const cat of ledger.categories) {
    if (cat.kind === "expense" && cat.isFixed === true) {
      fixedCategoryIds.add(cat.id);
    }
  }

  const recentTxns = listTransactions(db, { accountId: account.id, limit: 15 });
  const today = todayJakarta();

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link
          href="/accounts"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-mute transition-colors hover:text-ink"
        >
          <ArrowLeftIcon className="h-4 w-4 shrink-0" />
          <span>Semua akun</span>
        </Link>
      </div>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-8 xl:grid-cols-[520px_minmax(0,1fr)]">
        {/* Left column on laptop: header card + recent transactions */}
        <div className="flex min-w-0 flex-col gap-5">
          <section className="rounded-2xl border border-rule bg-card p-5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-[28px] leading-tight font-extrabold tracking-[-0.02em] text-ink lg:text-[32px]">
                {account.name}
              </h1>
              <KindChip kind={account.kind} />
              {!account.active ? (
                <span className="inline-flex items-center rounded-md border border-rule bg-paper px-2 py-0.5 text-[11px] font-semibold text-mute">
                  Nonaktif
                </span>
              ) : null}
            </div>

            <p className="mt-4 text-xs font-medium text-mute">
              {isInvestment ? "Nilai pasar" : "Saldo saat ini"}
            </p>
            <p
              className={`num mt-1 text-[32px] leading-tight tracking-[-0.02em] ${
                currentBalance < 0 ? "text-jebol-ink" : "text-ink"
              }`}
            >
              {formatIDR(currentBalance)}
            </p>

            {isInvestment ? (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span className="text-xs tabular-nums text-mute">
                  modal {formatIDR(cost)}
                </span>
                <GainChip gain={gain} cost={cost} />
                <span className="text-[11px] text-mute">belum terealisasi</span>
              </div>
            ) : null}

            {isLiability ? (
              <p className="mt-1.5 text-xs text-mute">
                utang, saldo 0 atau negatif
              </p>
            ) : null}
          </section>

          <section className="rounded-2xl border border-rule bg-card p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-[20px] leading-tight font-extrabold tracking-[-0.02em] text-ink">
                Transaksi terbaru
              </h2>
              <Link
                href={`/transactions?account=${account.id}`}
                className="text-xs font-semibold text-violet underline-offset-2 hover:underline"
              >
                Lihat semua
              </Link>
            </div>

            {recentTxns.length === 0 ? (
              <p className="mt-3 text-sm text-mute">
                Belum ada transaksi untuk akun ini.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-rule">
                {recentTxns.map((txn) => {
                  const isFixed =
                    txn.type === "expense" &&
                    txn.categoryId !== null &&
                    fixedCategoryIds.has(txn.categoryId);
                  const isTransfer = txn.type === "transfer";
                  const isIncome = txn.type === "income";
                  const isRefund = txn.type === "refund";
                  const isAdjustment = txn.type === "adjustment";
                  const isMutedRow = isFixed || isTransfer || isAdjustment;

                  let pillColor = "bg-violet";
                  if (isFixed) {
                    pillColor = "bg-slate";
                  } else if (isTransfer) {
                    pillColor = "bg-faint";
                  } else if (isIncome) {
                    pillColor = "bg-hemat";
                  } else if (isAdjustment) {
                    pillColor = "bg-pas";
                  }

                  const noteText = txn.note.trim();
                  const title = isTransfer
                    ? null
                    : noteText ||
                      txn.categoryName ||
                      (isAdjustment ? "Penyesuaian saldo" : "Transaksi");

                  let meta: string;
                  if (isTransfer) {
                    meta = [
                      "Transfer",
                      formatDateId(txn.occurredOn),
                      noteText || null,
                    ]
                      .filter(Boolean)
                      .join(" · ");
                  } else if (isAdjustment) {
                    meta = [
                      noteText ? "Penyesuaian saldo" : null,
                      formatDateId(txn.occurredOn),
                    ]
                      .filter(Boolean)
                      .join(" · ");
                  } else {
                    meta = [
                      txn.categoryName,
                      isRefund ? "refund" : null,
                      isFixed ? "tetap" : null,
                      formatDateId(txn.occurredOn),
                    ]
                      .filter(Boolean)
                      .join(" · ");
                  }

                  let amountDisplay: string;
                  let amountColor = "text-ink";
                  if (txn.type === "expense") {
                    amountDisplay = `−${formatIDR(txn.amount)}`;
                    amountColor = isFixed ? "text-mute" : "text-ink";
                  } else if (isIncome || isRefund) {
                    amountDisplay = `+${formatIDR(txn.amount)}`;
                    amountColor = "text-hemat-ink";
                  } else if (isTransfer) {
                    amountDisplay = formatIDR(txn.amount);
                    amountColor = "text-mute";
                  } else {
                    amountDisplay = `${
                      txn.amount > 0 ? "+" : txn.amount < 0 ? "−" : ""
                    }${formatIDR(Math.abs(txn.amount))}`;
                    amountColor = "text-mute";
                  }

                  return (
                    <li key={txn.id}>
                      <Link
                        href={`/transactions/${txn.id}`}
                        className="flex min-h-[56px] items-center gap-3 py-2.5 transition-colors hover:bg-paper/60"
                      >
                        <span
                          aria-hidden="true"
                          className={`h-6 w-[3px] shrink-0 rounded-full ${pillColor}`}
                        />
                        <div className="min-w-0 flex-1">
                          {isTransfer ? (
                            <p className="flex items-center gap-1 truncate text-sm font-semibold text-mute">
                              <span className="truncate">
                                {txn.accountName}
                              </span>
                              <ArrowRightIcon />
                              <span className="truncate">
                                {txn.toAccountName ?? "akun lain"}
                              </span>
                            </p>
                          ) : (
                            <p
                              className={`truncate text-sm font-semibold ${
                                isMutedRow ? "text-mute" : "text-ink"
                              }`}
                            >
                              {title}
                            </p>
                          )}
                          <p className="mt-0.5 truncate text-xs text-mute">
                            {meta}
                          </p>
                        </div>
                        <span
                          className={`num inline-flex shrink-0 items-center justify-end gap-1 text-right text-[14px] ${amountColor}`}
                        >
                          {isTransfer ? <TransferArrowsIcon /> : null}
                          <span>{amountDisplay}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Right column on laptop: reconcile or valuation card, then edit form */}
        <div className="flex min-w-0 flex-col gap-5">
          {isInvestment ? (
            <InvestmentValuationSection
              accountId={account.id}
              defaultDate={today}
              marketValue={currentBalance}
              cost={cost}
              snapshots={snapshots}
            />
          ) : (
            <ReconcileBox
              accountId={account.id}
              isLiability={isLiability}
              defaultDate={today}
            />
          )}

          <AccountForm
            defaultDate={today}
            initial={{
              id: account.id,
              name: account.name,
              kind: account.kind,
              openingBalanceAbs: Math.abs(account.openingBalance),
              openingDate: account.openingDate,
              aliases: formatAliases(account.aliases),
              active: account.active,
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default function AccountDetailPage({ params }: AccountDetailPageProps) {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-mute">
          Memuat detail akun...
        </div>
      }
    >
      <AccountDetailContent params={params} />
    </Suspense>
  );
}
