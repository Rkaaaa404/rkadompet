"use client";

import { useState, useTransition } from "react";
import { reviewTransactionAction } from "@/app/(app)/transactions/actions";
import { Stamp } from "@/components/stamp";

export interface StampButtonProps {
  txnId: number;
  reviewed: boolean;
}

export function StampButton({ txnId, reviewed }: StampButtonProps) {
  const [optimisticReviewed, setOptimisticReviewed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const isReviewed = reviewed || optimisticReviewed;

  function handleStamp() {
    setError(null);
    setOptimisticReviewed(true);
    startTransition(async () => {
      try {
        const res = await reviewTransactionAction(txnId);
        if (!res.ok) {
          setOptimisticReviewed(false);
          setError(res.error ?? "Gagal mengecap transaksi.");
        }
      } catch {
        setOptimisticReviewed(false);
        setError("Gagal mengecap transaksi.");
      }
    });
  }

  if (isReviewed) {
    return (
      <div className="flex h-11 w-11 shrink-0 items-center justify-center">
        <Stamp kind="check" size={32} label="Sudah dicap" />
      </div>
    );
  }

  return (
    <div className="flex shrink-0 flex-col items-end">
      <button
        type="button"
        disabled={isPending}
        onClick={handleStamp}
        aria-label="Cap transaksi ini"
        className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-card disabled:cursor-wait"
      >
        <Stamp kind="pending" size={32} label="Belum dicap" />
      </button>
      {error ? (
        <p
          role="alert"
          className="mt-0.5 max-w-[112px] text-right text-[11px] leading-tight font-medium text-jebol-ink"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
