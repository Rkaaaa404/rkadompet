"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { formString, parseNonNegativeRupiah } from "@/lib/form-helpers";
import { monthOf, parseAmount } from "@/lib/money";
import { ServiceError } from "@/lib/services/errors";
import {
  createTransaction,
  deleteTransaction,
  getTransactionById,
  markReviewed,
  updateTransaction,
} from "@/lib/services/transactions";

export interface TxnActionState {
  ok: boolean;
  error?: string;
}

const txnFormSchema = z.object({
  type: z.enum(["expense", "income", "transfer", "refund"], {
    message: "Jenis transaksi tidak valid",
  }),
  amountRaw: z.string().trim().min(1, "Jumlah wajib diisi"),
  occurredOn: z.string().trim().min(1, "Tanggal wajib diisi"),
  accountId: z.coerce
    .number()
    .int()
    .positive("Pilih akun terlebih dahulu"),
  toAccountId: z.string(),
  categoryId: z.string(),
  feeRaw: z.string(),
  note: z.string(),
});

function toUserError(err: unknown): string {
  if (err instanceof ServiceError) {
    return err.message;
  }
  return "Terjadi kesalahan saat menyimpan transaksi. Coba lagi.";
}

function parseTransactionFormData(formData: FormData):
  | {
      ok: true;
      payload: Record<string, unknown>;
      fee: number;
      occurredOn: string;
    }
  | { ok: false; error: string } {
  const parsed = txnFormSchema.safeParse({
    type: formString(formData, "type"),
    amountRaw: formString(formData, "amount"),
    occurredOn: formString(formData, "occurredOn"),
    accountId: formString(formData, "accountId"),
    toAccountId: formString(formData, "toAccountId"),
    categoryId: formString(formData, "categoryId"),
    feeRaw: formString(formData, "fee"),
    note: formString(formData, "note"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data transaksi tidak valid",
    };
  }

  const data = parsed.data;
  const amount = parseAmount(data.amountRaw);
  if (amount === null) {
    return {
      ok: false,
      error: "Format jumlah tidak valid (contoh: 35k, 1.5jt, atau 35.000)",
    };
  }

  if (data.type === "transfer") {
    const toId = Number(data.toAccountId);
    if (!Number.isInteger(toId) || toId <= 0) {
      return { ok: false, error: "Pilih akun tujuan transfer" };
    }
    if (toId === data.accountId) {
      return { ok: false, error: "Akun asal dan tujuan tidak boleh sama" };
    }

    const fee = parseNonNegativeRupiah(data.feeRaw);
    if (fee === null) {
      return {
        ok: false,
        error: "Format biaya admin tidak valid (contoh: 2.500 atau 2.5k)",
      };
    }

    return {
      ok: true,
      payload: {
        type: "transfer",
        occurredOn: data.occurredOn,
        amount,
        accountId: data.accountId,
        toAccountId: toId,
        categoryId: null,
        note: data.note.trim(),
        source: "web",
      },
      fee,
      occurredOn: data.occurredOn,
    };
  }

  const catId = Number(data.categoryId);
  if (!Number.isInteger(catId) || catId <= 0) {
    return { ok: false, error: "Pilih kategori terlebih dahulu" };
  }

  return {
    ok: true,
    payload: {
      type: data.type,
      occurredOn: data.occurredOn,
      amount,
      accountId: data.accountId,
      toAccountId: null,
      categoryId: catId,
      note: data.note.trim(),
      source: "web",
    },
    fee: 0,
    occurredOn: data.occurredOn,
  };
}

export async function createTransactionAction(
  _prevState: TxnActionState,
  formData: FormData,
): Promise<TxnActionState> {
  await requireSession();

  const built = parseTransactionFormData(formData);
  if (!built.ok) {
    return { ok: false, error: built.error };
  }

  try {
    createTransaction(db, built.payload, { fee: built.fee });
  } catch (err) {
    return { ok: false, error: toUserError(err) };
  }

  revalidatePath("/");
  revalidatePath("/transactions");
  revalidatePath("/accounts");
  revalidatePath("/net-worth");
  redirect(`/transactions?m=${monthOf(built.occurredOn)}`);
}

export async function updateTransactionAction(
  txnId: number,
  _prevState: TxnActionState,
  formData: FormData,
): Promise<TxnActionState> {
  await requireSession();

  const built = parseTransactionFormData(formData);
  if (!built.ok) {
    return { ok: false, error: built.error };
  }

  try {
    updateTransaction(db, txnId, built.payload, { fee: built.fee });
  } catch (err) {
    return { ok: false, error: toUserError(err) };
  }

  revalidatePath("/");
  revalidatePath("/transactions");
  revalidatePath(`/transactions/${txnId}`);
  revalidatePath("/accounts");
  revalidatePath("/net-worth");
  redirect(`/transactions?m=${monthOf(built.occurredOn)}`);
}

export async function deleteTransactionAction(
  txnId: number,
): Promise<TxnActionState> {
  await requireSession();

  let targetMonth: string | null = null;
  try {
    const existing = getTransactionById(db, txnId);
    if (existing) {
      targetMonth = monthOf(existing.occurredOn);
    }
    deleteTransaction(db, txnId);
  } catch (err) {
    return { ok: false, error: toUserError(err) };
  }

  revalidatePath("/");
  revalidatePath("/transactions");
  revalidatePath("/accounts");
  revalidatePath("/net-worth");
  redirect(targetMonth ? `/transactions?m=${targetMonth}` : "/transactions");
}

export interface ReviewActionState {
  ok: boolean;
  count?: number;
  error?: string;
}

export async function reviewAllAction(): Promise<ReviewActionState> {
  await requireSession();

  let count = 0;
  try {
    count = markReviewed(db);
  } catch (err) {
    return { ok: false, error: toUserError(err) };
  }

  revalidatePath("/");
  revalidatePath("/transactions");
  return { ok: true, count };
}

export async function reviewTransactionAction(
  id: number,
): Promise<ReviewActionState> {
  await requireSession();

  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, error: "ID transaksi tidak valid" };
  }

  let count = 0;
  try {
    count = markReviewed(db, [id]);
  } catch (err) {
    return { ok: false, error: toUserError(err) };
  }

  revalidatePath("/");
  revalidatePath("/transactions");
  return { ok: true, count };
}
