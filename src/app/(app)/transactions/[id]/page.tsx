import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TransactionForm } from "@/components/transaction-form";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { formatDateId } from "@/lib/dates";
import { formatIDR, todayJakarta } from "@/lib/money";
import { getAccountById, listAccounts } from "@/lib/services/accounts";
import { listCategories } from "@/lib/services/categories";
import { getTransactionById } from "@/lib/services/transactions";
import { DeleteAdjustmentButton } from "./delete-adjustment-button";

interface EditTransactionPageProps {
  params: Promise<{ id: string }>;
}

async function EditTransactionContent({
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

  const txn = getTransactionById(db, id);
  if (!txn) {
    notFound();
  }

  if (txn.type === "adjustment") {
    const account = getAccountById(db, txn.accountId);
    return (
      <div className="flex w-full max-w-[560px] flex-col gap-5">
        <h1 className="font-display text-[28px] leading-tight font-extrabold tracking-[-0.02em] text-ink lg:text-[32px]">
          Ubah transaksi
        </h1>
        <div className="flex flex-col gap-4 rounded-2xl border border-rule bg-card p-5">
          <div>
            <span className="inline-block rounded-full bg-sun-tint px-3 py-1 text-xs font-bold text-sun-ink">
              Penyesuaian saldo
            </span>
            <p
              className={`num mt-3 text-[26px] leading-tight ${
                txn.amount >= 0 ? "text-hemat-ink" : "text-jebol-ink"
              }`}
            >
              {txn.amount > 0 ? "+" : ""}
              {formatIDR(txn.amount)}
            </p>
            <p className="mt-1 text-sm text-mute">
              {account?.name ?? `Akun #${txn.accountId}`} ·{" "}
              {formatDateId(txn.occurredOn)}
            </p>
            {txn.note ? (
              <p className="mt-1.5 text-sm text-ink">{txn.note}</p>
            ) : null}
          </div>
          <DeleteAdjustmentButton txnId={txn.id} />
          <Link
            href="/transactions"
            className="flex min-h-11 items-center justify-center rounded-xl border border-rule bg-paper text-sm font-semibold text-mute transition-colors hover:border-faint hover:text-ink"
          >
            Kembali ke transaksi
          </Link>
        </div>
      </div>
    );
  }

  const accounts = listAccounts(db).map((a) => ({
    id: a.id,
    name: a.name,
    active: a.active,
  }));
  const categories = listCategories(db).map((c) => ({
    id: c.id,
    name: c.name,
    kind: c.kind,
    archived: c.archived,
  }));

  return (
    <div className="flex w-full max-w-[560px] flex-col gap-5">
      <h1 className="font-display text-[28px] leading-tight font-extrabold tracking-[-0.02em] text-ink lg:text-[32px]">
        Ubah transaksi
      </h1>
      <TransactionForm
        accounts={accounts}
        categories={categories}
        defaultDate={todayJakarta()}
        initial={{
          id: txn.id,
          type: txn.type,
          amount: txn.amount,
          occurredOn: txn.occurredOn,
          accountId: txn.accountId,
          toAccountId: txn.toAccountId,
          categoryId: txn.categoryId,
          fee: txn.fee,
          note: txn.note,
        }}
      />
    </div>
  );
}

export default function EditTransactionPage({
  params,
}: EditTransactionPageProps) {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-mute">
          Memuat transaksi...
        </div>
      }
    >
      <EditTransactionContent params={params} />
    </Suspense>
  );
}
