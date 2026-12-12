"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import {
  formString,
  parseNonNegativeRupiah,
  parseSignedRupiah,
} from "@/lib/form-helpers";
import {
  ASSET_CLASSES,
  ASSET_CLASS_LABELS,
  type AssetClass,
} from "@/lib/ledger";
import {
  createAccount,
  deleteOrDeactivateAccount,
  updateAccount,
} from "@/lib/services/accounts";
import { ServiceError } from "@/lib/services/errors";
import { deleteSnapshot, saveSnapshot } from "@/lib/services/investments";
import {
  postAdjustment,
  reconcileAccount,
  type ReconcileResult,
} from "@/lib/services/reconcile";

export interface ActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

export interface ReconcileActionState {
  ok: boolean;
  error?: string;
  result?: ReconcileResult & { date: string };
}

const accountActionSchema = z.object({
  name: z.string().trim().min(1, "Nama akun wajib diisi"),
  kind: z.enum(["bank", "ewallet", "cash", "liability", "investment"], {
    message: "Jenis akun tidak valid",
  }),
  openingBalanceRaw: z.string(),
  openingDate: z.string().min(1, "Tanggal mulai wajib diisi"),
  aliases: z.string(),
});

function toUserError(err: unknown): string {
  if (err instanceof ServiceError) {
    return err.message;
  }
  return "Terjadi kesalahan saat menyimpan akun. Coba lagi.";
}

export async function createAccountAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireSession();

  const parsed = accountActionSchema.safeParse({
    name: formString(formData, "name"),
    kind: formString(formData, "kind"),
    openingBalanceRaw: formString(formData, "openingBalance"),
    openingDate: formString(formData, "openingDate"),
    aliases: formString(formData, "aliases"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data akun tidak valid",
    };
  }

  const openingBalance = parseNonNegativeRupiah(parsed.data.openingBalanceRaw);
  if (openingBalance === null) {
    return {
      ok: false,
      error: "Format jumlah tidak valid (contoh: 500k, 1.5jt, atau 500.000)",
    };
  }

  try {
    createAccount(db, {
      name: parsed.data.name,
      kind: parsed.data.kind,
      openingBalance,
      openingDate: parsed.data.openingDate,
      aliases: parsed.data.aliases,
    });
  } catch (err) {
    return { ok: false, error: toUserError(err) };
  }

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath("/transactions");
  revalidatePath("/net-worth");
  redirect("/accounts");
}

export async function updateAccountAction(
  accountId: number,
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireSession();

  const parsed = accountActionSchema.safeParse({
    name: formString(formData, "name"),
    kind: formString(formData, "kind"),
    openingBalanceRaw: formString(formData, "openingBalance"),
    openingDate: formString(formData, "openingDate"),
    aliases: formString(formData, "aliases"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data akun tidak valid",
    };
  }

  const openingBalance = parseNonNegativeRupiah(parsed.data.openingBalanceRaw);
  if (openingBalance === null) {
    return {
      ok: false,
      error: "Format jumlah tidak valid (contoh: 500k, 1.5jt, atau 500.000)",
    };
  }

  const activeRaw = formData.get("active");
  const active = activeRaw === null ? undefined : activeRaw === "true";

  try {
    updateAccount(db, accountId, {
      name: parsed.data.name,
      kind: parsed.data.kind,
      openingBalance,
      openingDate: parsed.data.openingDate,
      aliases: parsed.data.aliases,
      active,
    });
  } catch (err) {
    return { ok: false, error: toUserError(err) };
  }

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath(`/accounts/${accountId}`);
  revalidatePath("/transactions");
  revalidatePath("/net-worth");
  return { ok: true, message: "Perubahan akun tersimpan" };
}

export async function deleteOrDeactivateAccountAction(
  accountId: number,
): Promise<ActionResult> {
  await requireSession();

  try {
    deleteOrDeactivateAccount(db, accountId);
  } catch (err) {
    return { ok: false, error: toUserError(err) };
  }

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath(`/accounts/${accountId}`);
  revalidatePath("/transactions");
  revalidatePath("/net-worth");
  redirect("/accounts");
}

const reconcileSchema = z.object({
  actualBalanceRaw: z.string().trim().min(1, "Masukkan saldo aktual"),
  date: z.string().min(1, "Tanggal wajib diisi"),
});

export async function previewReconcileAction(
  accountId: number,
  _prevState: ReconcileActionState,
  formData: FormData,
): Promise<ReconcileActionState> {
  await requireSession();

  const parsed = reconcileSchema.safeParse({
    actualBalanceRaw: formString(formData, "actualBalance"),
    date: formString(formData, "date"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data rekonsiliasi tidak valid",
    };
  }

  const actualBalance = parseSignedRupiah(parsed.data.actualBalanceRaw);
  if (actualBalance === null) {
    return {
      ok: false,
      error: "Format saldo tidak valid (contoh: 470k, 1.5jt, 0, atau -200k)",
    };
  }

  try {
    const result = reconcileAccount(
      db,
      accountId,
      actualBalance,
      parsed.data.date,
    );
    return { ok: true, result: { ...result, date: parsed.data.date } };
  } catch (err) {
    return { ok: false, error: toUserError(err) };
  }
}

const adjustmentSchema = z.object({
  gap: z.coerce.number().int("Selisih tidak valid"),
  date: z.string().min(1, "Tanggal wajib diisi"),
});

export async function postAdjustmentAction(
  accountId: number,
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireSession();

  const parsed = adjustmentSchema.safeParse({
    gap: formString(formData, "gap"),
    date: formString(formData, "date"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data penyesuaian tidak valid",
    };
  }

  try {
    postAdjustment(db, accountId, parsed.data.gap, parsed.data.date);
  } catch (err) {
    return { ok: false, error: toUserError(err) };
  }

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath(`/accounts/${accountId}`);
  revalidatePath("/transactions");
  revalidatePath("/net-worth");
  return { ok: true, message: "Penyesuaian saldo berhasil dicatat" };
}

export async function saveSnapshotAction(
  accountId: number,
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireSession();

  const valuedOn = formString(formData, "valuedOn").trim();
  if (!valuedOn) {
    return { ok: false, error: "Tanggal penilaian wajib diisi" };
  }

  const values: Partial<Record<AssetClass, number>> = {};
  for (const assetClass of ASSET_CLASSES) {
    const raw = formString(formData, assetClass);
    const parsedVal = parseNonNegativeRupiah(raw);
    if (parsedVal === null) {
      return {
        ok: false,
        error: `Format nilai ${ASSET_CLASS_LABELS[assetClass]} tidak valid (contoh: 1,5jt, 250k, atau 500.000)`,
      };
    }
    values[assetClass] = parsedVal;
  }

  try {
    saveSnapshot(db, accountId, valuedOn, values);
  } catch (err) {
    return { ok: false, error: toUserError(err) };
  }

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath(`/accounts/${accountId}`);
  revalidatePath("/net-worth");
  return { ok: true, message: "Nilai pasar berhasil disimpan" };
}

export async function deleteSnapshotAction(
  accountId: number,
  valuedOn: string,
): Promise<ActionResult> {
  await requireSession();

  try {
    deleteSnapshot(db, accountId, valuedOn);
  } catch (err) {
    return { ok: false, error: toUserError(err) };
  }

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath(`/accounts/${accountId}`);
  revalidatePath("/net-worth");
  return { ok: true, message: "Snapshot dihapus" };
}
