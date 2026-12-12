"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import {
  createAccountAction,
  deleteOrDeactivateAccountAction,
  updateAccountAction,
  type ActionResult,
} from "@/app/(app)/accounts/actions";
import {
  ACCOUNT_KIND_STYLES,
  BTN_DESTRUCTIVE_CLASS,
  BTN_DESTRUCTIVE_CONFIRM_CLASS,
  BTN_PRIMARY_CLASS,
  BTN_SECONDARY_CLASS,
  CheckIcon,
  FORM_ERROR_CLASS,
  FORM_INPUT_CLASS,
  FORM_LABEL_CLASS,
  FORM_SUCCESS_CLASS,
} from "@/components/akun/shared";
import type { AccountKind } from "@/lib/ledger";

export interface InitialAccountValues {
  id: number;
  name: string;
  kind: AccountKind;
  openingBalanceAbs: number;
  openingDate: string;
  aliases: string;
  active: boolean;
}

interface AccountFormProps {
  defaultDate: string;
  initial?: InitialAccountValues;
}

const KIND_OPTIONS: readonly AccountKind[] = [
  "bank",
  "ewallet",
  "cash",
  "liability",
  "investment",
];

const initialState: ActionResult = { ok: true };

export function AccountForm({ defaultDate, initial }: AccountFormProps) {
  const [kind, setKind] = useState<AccountKind>(initial?.kind ?? "bank");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, startDelete] = useTransition();

  const boundAction = initial
    ? updateAccountAction.bind(null, initial.id)
    : createAccountAction;

  const [state, formAction, isPending] = useActionState(
    boundAction,
    initialState,
  );

  function handleDelete() {
    if (!initial) return;
    setDeleteError(null);
    startDelete(async () => {
      const res = await deleteOrDeactivateAccountAction(initial.id);
      if (res && !res.ok && res.error) {
        setDeleteError(res.error);
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <form
        action={formAction}
        className="flex flex-col gap-4 rounded-2xl border border-rule bg-card p-5"
      >
        {initial ? (
          <h2 className="font-display text-[20px] leading-tight font-extrabold tracking-[-0.02em] text-ink">
            Ubah akun
          </h2>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="name" className={FORM_LABEL_CLASS}>
            Nama akun
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            defaultValue={initial?.name ?? ""}
            placeholder="Contoh: BCA, GoPay, Dompet, SPayLater"
            className={FORM_INPUT_CLASS}
          />
        </div>

        <div className="flex flex-col gap-2">
          <span id="kind-label" className={FORM_LABEL_CLASS}>
            Jenis akun
          </span>
          <input type="hidden" name="kind" value={kind} />
          <div
            role="radiogroup"
            aria-labelledby="kind-label"
            className="flex flex-wrap gap-2"
          >
            {KIND_OPTIONS.map((value) => {
              const style = ACCOUNT_KIND_STYLES[value];
              const selected = kind === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setKind(value)}
                  className={`inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-violet focus-visible:outline-offset-1 ${
                    selected
                      ? style.pickerSelectedClass
                      : "border-rule bg-card text-mute hover:bg-paper hover:text-ink"
                  }`}
                >
                  {selected ? (
                    <CheckIcon className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 shrink-0 rounded-full ${style.dotClass}`}
                    />
                  )}
                  <span>{style.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="openingBalance" className={FORM_LABEL_CLASS}>
            {kind === "liability" ? "Utang awal (Rp)" : "Saldo awal (Rp)"}
          </label>
          <input
            id="openingBalance"
            name="openingBalance"
            type="text"
            inputMode="decimal"
            defaultValue={
              initial ? String(initial.openingBalanceAbs) : "0"
            }
            placeholder={
              kind === "liability"
                ? "Masukkan sebagai angka positif, mis. 200k"
                : "Contoh: 0, 500k, atau 1.5jt"
            }
            className={`${FORM_INPUT_CLASS} tabular-nums`}
          />
          {kind === "liability" ? (
            <p className="text-xs text-mute">
              Utang awal akan disimpan sebagai saldo negatif.
            </p>
          ) : kind === "investment" ? (
            <p className="text-xs text-mute">
              Saldo awal = total modal yang sudah kamu setor sebelum tanggal
              mulai.
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="openingDate" className={FORM_LABEL_CLASS}>
            Tanggal mulai
          </label>
          <input
            id="openingDate"
            name="openingDate"
            type="date"
            required
            defaultValue={initial?.openingDate ?? defaultDate}
            className={FORM_INPUT_CLASS}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="aliases" className={FORM_LABEL_CLASS}>
            Alias (pisahkan dengan koma)
          </label>
          <input
            id="aliases"
            name="aliases"
            type="text"
            defaultValue={initial?.aliases ?? ""}
            placeholder="Contoh: bca, mbca, debit"
            className={FORM_INPUT_CLASS}
          />
        </div>

        {initial && !initial.active ? (
          <div className="flex items-center gap-2.5 pt-0.5">
            <input
              id="active"
              name="active"
              type="checkbox"
              value="true"
              defaultChecked={false}
              className="h-5 w-5 rounded border-rule accent-violet"
            />
            <label htmlFor="active" className="text-sm text-ink">
              Aktifkan kembali akun ini
            </label>
          </div>
        ) : null}

        {!state.ok && state.error ? (
          <p role="alert" className={FORM_ERROR_CLASS}>
            {state.error}
          </p>
        ) : null}

        {state.ok && state.message ? (
          <p className={FORM_SUCCESS_CLASS}>{state.message}</p>
        ) : null}

        <div className="flex flex-col gap-2 pt-1 sm:flex-row-reverse">
          <button
            type="submit"
            disabled={isPending}
            className={`${BTN_PRIMARY_CLASS} sm:flex-[2]`}
          >
            {isPending
              ? "Menyimpan..."
              : initial
                ? "Simpan perubahan"
                : "Buat akun"}
          </button>
          <Link
            href="/accounts"
            className={`${BTN_SECONDARY_CLASS} w-full sm:flex-1`}
          >
            Kembali
          </Link>
        </div>
      </form>

      {initial ? (
        <div className="rounded-2xl border border-rule bg-card p-5">
          {deleteError ? (
            <p role="alert" className={`mb-3 ${FORM_ERROR_CLASS}`}>
              {deleteError}
            </p>
          ) : null}
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className={`${BTN_DESTRUCTIVE_CLASS} w-full`}
            >
              Hapus atau nonaktifkan akun
            </button>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm leading-relaxed text-ink">
                Akun tanpa transaksi atau riwayat nilai akan dihapus permanen.
                Jika sudah ada transaksi atau riwayat nilai, akun akan
                dinonaktifkan agar riwayat tetap utuh.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  disabled={isDeleting}
                  className={`${BTN_SECONDARY_CLASS} flex-1`}
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className={`${BTN_DESTRUCTIVE_CONFIRM_CLASS} flex-1`}
                >
                  {isDeleting ? "Memproses..." : "Lanjutkan"}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
