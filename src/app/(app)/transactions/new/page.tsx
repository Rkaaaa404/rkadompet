import { Suspense } from "react";
import { TransactionForm } from "@/components/transaction-form";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { todayJakarta } from "@/lib/money";
import { listAccounts } from "@/lib/services/accounts";
import { listCategories } from "@/lib/services/categories";

async function NewTransactionContent() {
  await requireSession();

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
        Catat transaksi
      </h1>
      <TransactionForm
        accounts={accounts}
        categories={categories}
        defaultDate={todayJakarta()}
      />
    </div>
  );
}

export default function NewTransactionPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-mute">
          Memuat formulir...
        </div>
      }
    >
      <NewTransactionContent />
    </Suspense>
  );
}
