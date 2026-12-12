"use client";

import { useState, useTransition } from "react";
import { markSeenAction } from "@/app/(app)/devices/actions";
import { Stamp } from "@/components/stamp";

interface MarkSeenButtonProps {
  deviceId: number;
  deviceName?: string;
}

export function MarkSeenButton({
  deviceId,
  deviceName,
}: MarkSeenButtonProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleClick() {
    setError(null);
    startTransition(async () => {
      const res = await markSeenAction(deviceId);
      if (res && !res.ok && res.error) {
        setError(res.error);
      }
    });
  }

  const ariaLabel = deviceName
    ? `Tandai ${deviceName} masih ada`
    : "Tandai perangkat masih ada";

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleClick}
        disabled={isPending}
        aria-label={ariaLabel}
        title="Masih ada"
        className="group inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-hemat-tint/50 disabled:opacity-60"
      >
        <span aria-hidden="true" className="inline-flex items-center justify-center">
          <Stamp
            kind="pending"
            size={32}
            word={isPending ? "..." : undefined}
            label=""
          />
        </span>
      </button>
      {error ? (
        <span className="text-[11px] font-medium text-jebol-ink">{error}</span>
      ) : null}
    </div>
  );
}
