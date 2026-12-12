"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  postAdjustmentAction,
  previewReconcileAction,
  type ActionResult,
  type ReconcileActionState,
} from "@/app/(app)/accounts/actions";
import {
  BTN_PRIMARY_CLASS,
  BTN_SECONDARY_CLASS,
  CheckIcon,
  FORM_ERROR_CLASS,
  FORM_INPUT_CLASS,
  FORM_LABEL_CLASS,
  FORM_SUCCESS_CLASS,
} from "@/components/akun/shared";
import { formatIDR } from "@/lib/money";

interface ReconcileBoxProps {
  accountId: number;
  isLiability: boolean;
  defaultDate: string;
}

const initialPreview: ReconcileActionState = { ok: true };
const initialAdjust: ActionResult = { ok: true };

export function ReconcileBox({
  accountId,
  isLiability,
  defaultDate,
}: ReconcileBoxProps) {
  const [previewState, previewAction, isPreviewing] = useActionState(
    previewReconcileAction.bind(null, accountId),
    initialPreview,
  );

  const [adjustState, adjustAction, isAdjusting] = useActionState(
    postAdjustmentAction.bind(null, accountId),
    initialAdjust,
  );

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-rule bg-card p-5">
      <div>
        <h2 className="font-display text-[20px] leading-tight font-extrabold tracking-[-0.02em] text-ink">
          Rekonsiliasi saldo
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-mute">
          Cocokkan catatan rkadompet dengan saldo asli di aplikasi bank atau
          e-wallet.
        </p>
      </div>

      <form action={previewAction} className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="actualBalance" className={FORM_LABEL_CLASS}>
            Saldo di aplikasi bank
          </label>
          <input
            id="actualBalance"
            name="actualBalance"
            type="text"
            inputMode="decimal"
            required
            placeholder={
              isLiability
                ? "Contoh: -200k atau 0"
                : "Contoh: 470k atau 470.000"
            }
            className={`${FORM_INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="reconcileDate" className={FORM_LABEL_CLASS}>
            Per tanggal
          </label>
          <input
            id="reconcileDate"
            name="date"
            type="date"
            required
            defaultValue={defaultDate}
            className={FORM_INPUT_CLASS}
          />
        </div>

        {!previewState.ok && previewState.error ? (
          <p role="alert" className={FORM_ERROR_CLASS}>
            {previewState.error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isPreviewing}
          className={`${BTN_SECONDARY_CLASS} w-full`}
        >
          {isPreviewing ? "Menghitung..." : "Cek selisih"}
        </button>
      </form>

      {previewState.ok && previewState.result ? (
        <div className="rounded-xl border border-rule bg-paper p-4">
          <dl className="flex flex-col gap-2 text-sm">
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-mute">Saldo tercatat</dt>
              <dd className="num text-ink">
                {formatIDR(previewState.result.computed)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-mute">Saldo aktual</dt>
              <dd className="num text-ink">
                {formatIDR(previewState.result.actual)}
              </dd>
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2 border-t border-rule pt-2">
              <dt className="font-semibold text-ink">Selisih</dt>
              <dd
                className={`num ${
                  previewState.result.gap === 0
                    ? "text-hemat-ink"
                    : "text-pas-ink"
                }`}
              >
                {previewState.result.gap > 0 ? "+" : ""}
                {formatIDR(previewState.result.gap)}
              </dd>
            </div>
          </dl>

          {previewState.result.gap === 0 ? (
            <p className="mt-3 flex items-center gap-1.5 text-[13px] font-medium text-hemat-ink">
              <CheckIcon className="h-4 w-4 shrink-0" />
              <span>Saldo sudah cocok! Tidak perlu penyesuaian.</span>
            </p>
          ) : (
            <div className="mt-3 flex flex-col gap-2">
              <Link
                href={`/transactions?account=${accountId}`}
                className={`${BTN_SECONDARY_CLASS} w-full`}
              >
                Saya cek dulu transaksinya
              </Link>
              <form action={adjustAction}>
                <input
                  type="hidden"
                  name="gap"
                  value={String(previewState.result.gap)}
                />
                <input
                  type="hidden"
                  name="date"
                  value={previewState.result.date}
                />
                <button
                  type="submit"
                  disabled={isAdjusting}
                  className={BTN_PRIMARY_CLASS}
                >
                  {isAdjusting ? "Mencatat..." : "Buat penyesuaian"}
                </button>
              </form>
            </div>
          )}
        </div>
      ) : null}

      {!adjustState.ok && adjustState.error ? (
        <p role="alert" className={FORM_ERROR_CLASS}>
          {adjustState.error}
        </p>
      ) : null}

      {adjustState.ok && adjustState.message ? (
        <p className={FORM_SUCCESS_CLASS}>{adjustState.message}</p>
      ) : null}
    </section>
  );
}
