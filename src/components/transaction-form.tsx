"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import {
  createTransactionAction,
  deleteTransactionAction,
  updateTransactionAction,
  type TxnActionState,
} from "@/app/(app)/transactions/actions";
import { Coin } from "@/components/brand/coin";

export interface SimpleAccount {
  id: number;
  name: string;
  active: boolean;
}

export interface SimpleCategory {
  id: number;
  name: string;
  kind: "expense" | "income";
  archived: boolean;
}

export interface InitialTxnValues {
  id: number;
  type: "expense" | "income" | "transfer" | "refund";
  amount: number;
  occurredOn: string;
  accountId: number;
  toAccountId: number | null;
  categoryId: number | null;
  fee: number;
  note: string;
}

interface TransactionFormProps {
  accounts: SimpleAccount[];
  categories: SimpleCategory[];
  defaultDate: string;
  initial?: InitialTxnValues;
}

const TYPE_TABS: {
  value: "expense" | "income" | "transfer" | "refund";
  label: string;
}[] = [
  { value: "expense", label: "Keluar" },
  { value: "income", label: "Masuk" },
  { value: "transfer", label: "Transfer" },
  { value: "refund", label: "Refund" },
];

const INPUT_CLASS =
  "min-h-11 w-full rounded-xl border border-rule bg-card px-3 text-[15px] text-ink outline-none transition-colors placeholder:text-faint focus:border-violet focus:ring-2 focus:ring-violet/20";

const LABEL_CLASS = "text-[13px] font-medium text-mute";

const initialState: TxnActionState = { ok: true };

export function TransactionForm({
  accounts,
  categories,
  defaultDate,
  initial,
}: TransactionFormProps) {
  const [type, setType] = useState<"expense" | "income" | "transfer" | "refund">(
    initial?.type ?? "expense",
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, startDelete] = useTransition();

  const boundAction = initial
    ? updateTransactionAction.bind(null, initial.id)
    : createTransactionAction;

  const [state, formAction, isPending] = useActionState(
    boundAction,
    initialState,
  );

  const availableAccounts = accounts.filter(
    (a) =>
      a.active ||
      a.id === initial?.accountId ||
      a.id === initial?.toAccountId,
  );

  const targetCategoryKind = type === "income" ? "income" : "expense";
  const filteredCategories = categories.filter(
    (c) =>
      c.kind === targetCategoryKind &&
      (!c.archived || c.id === initial?.categoryId),
  );

  const defaultAccountId =
    initial?.accountId ?? availableAccounts[0]?.id ?? "";
  const defaultToAccountId =
    initial?.toAccountId ??
    availableAccounts.find((a) => a.id !== defaultAccountId)?.id ??
    "";

  function handleDelete() {
    if (!initial) return;
    setDeleteError(null);
    startDelete(async () => {
      const res = await deleteTransactionAction(initial.id);
      if (res && !res.ok && res.error) {
        setDeleteError(res.error);
      }
    });
  }

  if (availableAccounts.length === 0) {
    return (
      <div className="rounded-2xl border border-rule bg-card p-6 text-center">
        <Coin size={48} edge="ink" mark="check" className="mx-auto" />
        <p className="mt-4 text-sm text-mute">
          Tambahkan akun terlebih dahulu sebelum mencatat transaksi.
        </p>
        <Link
          href="/accounts/new"
          className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-violet px-5 text-sm font-bold text-on-violet transition-colors hover:bg-violet/90"
        >
          Tambah akun
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <form
        action={formAction}
        className="flex flex-col gap-4 rounded-2xl border border-rule bg-card p-5"
      >
        <input type="hidden" name="type" value={type} />

        {/* Type segmented control */}
        <div
          role="tablist"
          aria-label="Jenis transaksi"
          className="grid grid-cols-4 gap-1 rounded-xl border border-rule bg-paper p-1"
        >
          {TYPE_TABS.map((tab) => {
            const selected = type === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setType(tab.value)}
                className={`min-h-10 cursor-pointer rounded-lg px-1 text-xs font-bold transition-colors ${
                  selected
                    ? "bg-ink text-paper"
                    : "text-mute hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Amount */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="amount" className={LABEL_CLASS}>
            Jumlah (Rp)
          </label>
          <input
            id="amount"
            name="amount"
            type="text"
            inputMode="decimal"
            required
            defaultValue={initial ? String(initial.amount) : ""}
            placeholder="Contoh: 35k, 1.5jt, atau 35.000"
            className={`${INPUT_CLASS} tabular-nums`}
          />
        </div>

        {/* Date */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="occurredOn" className={LABEL_CLASS}>
            Tanggal
          </label>
          <input
            id="occurredOn"
            name="occurredOn"
            type="date"
            required
            defaultValue={initial?.occurredOn ?? defaultDate}
            className={INPUT_CLASS}
          />
        </div>

        {/* Account (or From Account) */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="accountId" className={LABEL_CLASS}>
            {type === "transfer" ? "Dari akun" : "Akun"}
          </label>
          <select
            id="accountId"
            name="accountId"
            required
            defaultValue={String(defaultAccountId)}
            className={INPUT_CLASS}
          >
            {availableAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
                {!acc.active ? " (Nonaktif)" : ""}
              </option>
            ))}
          </select>
        </div>

        {/* To Account + Fee for Transfer */}
        {type === "transfer" ? (
          <>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="toAccountId" className={LABEL_CLASS}>
                Ke akun
              </label>
              <select
                id="toAccountId"
                name="toAccountId"
                required
                defaultValue={String(defaultToAccountId)}
                className={INPUT_CLASS}
              >
                {availableAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                    {!acc.active ? " (Nonaktif)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="fee" className={LABEL_CLASS}>
                Biaya admin (opsional)
              </label>
              <input
                id="fee"
                name="fee"
                type="text"
                inputMode="decimal"
                defaultValue={initial && initial.fee > 0 ? String(initial.fee) : ""}
                placeholder="Kosongkan jika gratis (contoh: 1k, 2.500)"
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          </>
        ) : (
          /* Category for non-transfer */
          <div className="flex flex-col gap-1.5">
            <label htmlFor="categoryId" className={LABEL_CLASS}>
              Kategori
            </label>
            <select
              key={targetCategoryKind}
              id="categoryId"
              name="categoryId"
              required
              defaultValue={
                initial?.categoryId &&
                filteredCategories.some((c) => c.id === initial.categoryId)
                  ? String(initial.categoryId)
                  : String(filteredCategories[0]?.id ?? "")
              }
              className={INPUT_CLASS}
            >
              {filteredCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                  {cat.archived ? " (Arsip)" : ""}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Note */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="note" className={LABEL_CLASS}>
            Catatan (opsional)
          </label>
          <input
            id="note"
            name="note"
            type="text"
            defaultValue={initial?.note ?? ""}
            placeholder="Contoh: Nasi padang siang"
            className={INPUT_CLASS}
          />
        </div>

        {!state.ok && state.error ? (
          <p
            role="alert"
            className="rounded-xl border border-jebol/25 bg-jebol/10 px-3.5 py-2.5 text-sm font-medium text-jebol-ink"
          >
            {state.error}
          </p>
        ) : null}

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="submit"
            disabled={isPending}
            className="min-h-12 w-full cursor-pointer rounded-xl bg-violet px-4 text-sm font-bold text-on-violet transition-colors hover:bg-violet/90 disabled:cursor-wait disabled:opacity-60"
          >
            {isPending
              ? "Menyimpan..."
              : initial
                ? "Simpan perubahan"
                : "Simpan transaksi"}
          </button>
          <Link
            href="/transactions"
            className="flex min-h-11 w-full items-center justify-center rounded-xl border border-rule bg-paper text-sm font-semibold text-mute transition-colors hover:border-faint hover:text-ink"
          >
            Batal
          </Link>
        </div>
      </form>

      {initial ? (
        <div className="rounded-2xl border border-rule bg-card p-5">
          {deleteError ? (
            <p
              role="alert"
              className="mb-3 rounded-xl border border-jebol/25 bg-jebol/10 px-3.5 py-2.5 text-sm font-medium text-jebol-ink"
            >
              {deleteError}
            </p>
          ) : null}
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="min-h-11 w-full cursor-pointer rounded-xl border border-jebol bg-card text-sm font-bold text-jebol-ink transition-colors hover:bg-jebol/10"
            >
              Hapus transaksi
            </button>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-ink">
                Yakin ingin menghapus transaksi ini? Tindakan ini tidak bisa
                dibatalkan.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  disabled={isDeleting}
                  className="min-h-11 flex-1 cursor-pointer rounded-xl border border-rule bg-paper text-sm font-semibold text-ink transition-colors hover:border-faint disabled:opacity-60"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="min-h-11 flex-1 cursor-pointer rounded-xl bg-jebol text-sm font-bold text-card transition-colors hover:bg-jebol/90 disabled:cursor-wait disabled:opacity-60"
                >
                  {isDeleting ? "Menghapus..." : "Ya, hapus"}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
