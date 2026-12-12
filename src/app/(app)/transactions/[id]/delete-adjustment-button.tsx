"use client";

import { useState, useTransition } from "react";
import { deleteTransactionAction } from "@/app/(app)/transactions/actions";

export function DeleteAdjustmentButton({ txnId }: { txnId: number }) {
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      const res = await deleteTransactionAction(txnId);
      if (res && !res.ok && res.error) {
        setError(res.error);
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-jebol/25 bg-jebol/10 px-3.5 py-2.5 text-sm font-medium text-jebol-ink"
        >
          {error}
        </p>
      ) : null}
      {!confirm ? (
        <button
          type="button"
          onClick={() => setConfirm(true)}
          className="min-h-11 w-full cursor-pointer rounded-xl border border-jebol bg-card text-sm font-bold text-jebol-ink transition-colors hover:bg-jebol/10"
        >
          Hapus penyesuaian ini
        </button>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-ink">
            Yakin ingin menghapus penyesuaian saldo ini?
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setConfirm(false)}
              disabled={isPending}
              className="min-h-11 flex-1 cursor-pointer rounded-xl border border-rule bg-paper text-sm font-semibold text-ink transition-colors hover:border-faint disabled:opacity-60"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={isPending}
              className="min-h-11 flex-1 cursor-pointer rounded-xl bg-jebol text-sm font-bold text-card transition-colors hover:bg-jebol/90 disabled:cursor-wait disabled:opacity-60"
            >
              {isPending ? "Menghapus..." : "Ya, hapus"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
