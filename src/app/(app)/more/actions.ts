"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import {
  formString,
  parseNonNegativeRupiah,
  parseOptionalPositiveRupiah,
} from "@/lib/form-helpers";
import { ServiceError } from "@/lib/services/errors";
import { updateSettings } from "@/lib/services/settings";

export interface SettingsActionState {
  ok: boolean;
  error?: string;
  message?: string;
}

function toUserError(err: unknown): string {
  if (err instanceof ServiceError) {
    return err.message;
  }
  return "Terjadi kesalahan saat menyimpan pengaturan. Coba lagi.";
}

export async function updateSettingsAction(
  _prevState: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  await requireSession();

  const monthlyAllowanceRaw = formString(formData, "monthlyAllowance").trim();
  const savingsFloorRaw = formString(formData, "savingsFloor").trim();
  const allowanceCategoryIdRaw = formString(
    formData,
    "allowanceCategoryId",
  ).trim();

  if (monthlyAllowanceRaw === "") {
    return { ok: false, error: "Uang bulanan wajib diisi" };
  }

  const allowanceResult = parseOptionalPositiveRupiah(monthlyAllowanceRaw);
  if (!allowanceResult.ok || allowanceResult.value === null) {
    return {
      ok: false,
      error: "Format uang bulanan tidak valid (contoh: 3jt atau 3.000.000)",
    };
  }

  const savingsFloor = parseNonNegativeRupiah(savingsFloorRaw);
  if (savingsFloor === null) {
    return {
      ok: false,
      error:
        "Format minimal disisihkan tidak valid (contoh: 1jt atau 1.000.000)",
    };
  }

  let allowanceCategoryId: number | null = null;
  if (allowanceCategoryIdRaw !== "") {
    const parsedId = Number(allowanceCategoryIdRaw);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      return { ok: false, error: "Kategori kiriman tidak valid" };
    }
    allowanceCategoryId = parsedId;
  }

  try {
    updateSettings(db, {
      monthlyAllowance: allowanceResult.value,
      savingsFloor,
      allowanceCategoryId,
    });
  } catch (err) {
    return { ok: false, error: toUserError(err) };
  }

  revalidatePath("/");
  revalidatePath("/transactions");
  revalidatePath("/more");
  return { ok: true, message: "Pengaturan uang bulanan disimpan" };
}
