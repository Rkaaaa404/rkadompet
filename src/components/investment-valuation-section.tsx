"use client";

import { useActionState, useState, useTransition } from "react";
import {
  deleteSnapshotAction,
  saveSnapshotAction,
  type ActionResult,
} from "@/app/(app)/accounts/actions";
import {
  BTN_PRIMARY_CLASS,
  FORM_ERROR_CLASS,
  FORM_INPUT_CLASS,
  FORM_LABEL_CLASS,
  FORM_SUCCESS_CLASS,
  GainChip,
} from "@/components/akun/shared";
import { formatDateId } from "@/lib/dates";
import {
  ASSET_CLASSES,
  ASSET_CLASS_LABELS,
  type AssetClass,
} from "@/lib/ledger";
import { formatIDR } from "@/lib/money";
import type { InvestmentSnapshot } from "@/lib/services/investments";

interface InvestmentValuationSectionProps {
  accountId: number;
  defaultDate: string;
  marketValue: number;
  cost: number;
  snapshots: InvestmentSnapshot[];
}

const initialState: ActionResult = { ok: true };

export function InvestmentValuationSection({
  accountId,
  defaultDate,
  marketValue,
  cost,
  snapshots,
}: InvestmentValuationSectionProps) {
  const [state, formAction, isPending] = useActionState(
    saveSnapshotAction.bind(null, accountId),
    initialState,
  );
  const [confirmDeleteDate, setConfirmDeleteDate] = useState<string | null>(
    null,
  );
  const [deletingDate, setDeletingDate] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, startDelete] = useTransition();

  const latest = snapshots[0] ?? null;
  const latestMap = new Map<AssetClass, number>(
    latest ? latest.rows.map((r) => [r.assetClass, r.value]) : [],
  );

  const gain = marketValue - cost;

  function handleDeleteSnapshot(valuedOn: string) {
    setDeleteError(null);
    setDeletingDate(valuedOn);
    startDelete(async () => {
      const res = await deleteSnapshotAction(accountId, valuedOn);
      if (res && !res.ok && res.error) {
        setDeleteError(res.error);
      } else {
        setConfirmDeleteDate(null);
      }
      setDeletingDate(null);
    });
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Nilai pasar summary & latest snapshot breakdown */}
      <section className="flex flex-col gap-4 rounded-2xl border border-rule bg-card p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-[20px] leading-tight font-extrabold tracking-[-0.02em] text-ink">
            Nilai pasar
          </h2>
          {latest ? (
            <span className="text-xs text-mute">
              Snapshot per {formatDateId(latest.valuedOn)}
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-rule bg-paper p-3">
            <p className="text-xs text-mute">Modal disetor</p>
            <p className="num mt-1 text-[16px] leading-snug text-ink">
              {formatIDR(cost)}
            </p>
          </div>
          <div className="rounded-xl border border-rule bg-paper p-3">
            <p className="text-xs text-mute">Untung / rugi</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <GainChip gain={gain} cost={cost} />
              <span className="text-[11px] text-mute">belum terealisasi</span>
            </div>
          </div>
        </div>

        {latest ? (
          <div className="flex flex-col gap-2.5">
            <ul className="divide-y divide-rule">
              {latest.rows.map((row) => {
                const pct =
                  latest.total > 0
                    ? Math.round((row.value / latest.total) * 100)
                    : 0;
                return (
                  <li
                    key={row.assetClass}
                    className="flex items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <span className="font-medium text-ink">
                      {ASSET_CLASS_LABELS[row.assetClass]}
                    </span>
                    <span className="text-right">
                      <span className="num text-[14px] text-ink">
                        {formatIDR(row.value)}
                      </span>{" "}
                      <span className="text-xs tabular-nums text-mute">
                        ({pct}%)
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
            {marketValue !== latest.total ? (
              <p className="rounded-xl border border-rule bg-paper px-3.5 py-2.5 text-xs leading-relaxed text-mute">
                Nilai saat ini ({formatIDR(marketValue)}) sudah menyesuaikan
                transfer masuk/keluar setelah {formatDateId(latest.valuedOn)}.
              </p>
            ) : null}
          </div>
        ) : (
          <p className="rounded-xl border border-rule bg-paper px-3.5 py-2.5 text-xs leading-relaxed text-mute">
            Belum ada snapshot nilai pasar. Saat ini nilai mengikuti total modal
            yang disetor.
          </p>
        )}
      </section>

      {/* Form Update nilai */}
      <section className="flex flex-col gap-4 rounded-2xl border border-rule bg-card p-5">
        <div>
          <h2 className="font-display text-[20px] leading-tight font-extrabold tracking-[-0.02em] text-ink">
            Update nilai
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-mute">
            Masukkan nilai pasar per kelas aset (kosongkan atau isi 0 jika tidak
            ada). Format: 1,5jt, 250k, atau 500.000.
          </p>
        </div>

        <form action={formAction} className="flex flex-col gap-3.5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="valuedOn" className={FORM_LABEL_CLASS}>
              Tanggal penilaian
            </label>
            <input
              id="valuedOn"
              name="valuedOn"
              type="date"
              required
              max={defaultDate}
              defaultValue={defaultDate}
              className={FORM_INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {ASSET_CLASSES.map((assetClass) => {
              const existingVal = latestMap.get(assetClass);
              return (
                <div key={assetClass} className="flex flex-col gap-1.5">
                  <label
                    htmlFor={`asset-${assetClass}`}
                    className={FORM_LABEL_CLASS}
                  >
                    {ASSET_CLASS_LABELS[assetClass]}
                  </label>
                  <input
                    id={`asset-${assetClass}`}
                    name={assetClass}
                    type="text"
                    inputMode="decimal"
                    defaultValue={
                      existingVal && existingVal > 0 ? String(existingVal) : ""
                    }
                    placeholder="Contoh: 1,5jt atau 250k"
                    className={`${FORM_INPUT_CLASS} tabular-nums`}
                  />
                </div>
              );
            })}
          </div>

          {!state.ok && state.error ? (
            <p role="alert" className={FORM_ERROR_CLASS}>
              {state.error}
            </p>
          ) : null}

          {state.ok && state.message ? (
            <p className={FORM_SUCCESS_CLASS}>{state.message}</p>
          ) : null}

          <button
            type="submit"
            disabled={isPending}
            className={BTN_PRIMARY_CLASS}
          >
            {isPending ? "Menyimpan..." : "Simpan nilai pasar"}
          </button>
        </form>
      </section>

      {/* Snapshot history */}
      <section className="rounded-2xl border border-rule bg-card p-5">
        <h2 className="font-display text-[20px] leading-tight font-extrabold tracking-[-0.02em] text-ink">
          Riwayat snapshot
        </h2>

        {deleteError ? (
          <p role="alert" className={`mt-3 ${FORM_ERROR_CLASS}`}>
            {deleteError}
          </p>
        ) : null}

        {snapshots.length === 0 ? (
          <p className="mt-3 text-sm text-mute">
            Belum ada riwayat snapshot nilai pasar.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-rule">
            {snapshots.map((snap) => {
              const isRowConfirming = confirmDeleteDate === snap.valuedOn;
              const isRowDeleting = isDeleting && deletingDate === snap.valuedOn;
              const breakdownText = snap.rows
                .map(
                  (r) =>
                    `${ASSET_CLASS_LABELS[r.assetClass]} ${formatIDR(r.value)}`,
                )
                .join(" · ");
              return (
                <li
                  key={snap.valuedOn}
                  className="flex flex-wrap items-start justify-between gap-3 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="num text-[15px] leading-snug text-ink">
                      {formatIDR(snap.total)}
                    </p>
                    <p className="mt-0.5 text-xs text-mute">
                      {formatDateId(snap.valuedOn)}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-mute">
                      {breakdownText}
                    </p>
                  </div>
                  {isRowConfirming ? (
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => setConfirmDeleteDate(null)}
                        className="min-h-9 cursor-pointer rounded-lg border border-rule bg-card px-2.5 text-xs font-semibold text-ink transition-colors hover:bg-paper disabled:opacity-50"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => handleDeleteSnapshot(snap.valuedOn)}
                        className="min-h-9 cursor-pointer rounded-lg bg-jebol px-2.5 text-xs font-semibold text-card transition-colors hover:bg-jebol/90 disabled:cursor-wait disabled:opacity-50"
                      >
                        {isRowDeleting ? "Menghapus..." : "Ya, hapus"}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => {
                        setDeleteError(null);
                        setConfirmDeleteDate(snap.valuedOn);
                      }}
                      className="min-h-9 shrink-0 cursor-pointer rounded-lg border border-jebol bg-card px-3 text-xs font-semibold text-jebol-ink transition-colors hover:bg-jebol/10 disabled:opacity-50"
                    >
                      Hapus
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
