"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { formString, parseOptionalPositiveRupiah } from "@/lib/form-helpers";
import {
  archiveCategory,
  createCategory,
  updateCategory,
} from "@/lib/services/categories";
import { ServiceError } from "@/lib/services/errors";

export interface CategoryActionState {
  ok: boolean;
  error?: string;
  message?: string;
}

const categoryFormSchema = z.object({
  name: z.string().trim().min(1, "Nama kategori wajib diisi"),
  kind: z.enum(["expense", "income"], {
    message: "Jenis kategori tidak valid",
  }),
  group: z.string(),
  aliases: z.string(),
  monthlyBudgetRaw: z.string(),
  isFixedRaw: z.string(),
  dueDayRaw: z.string(),
});

function parseFixedFields(
  kind: "expense" | "income",
  isFixedRaw: string,
  dueDayRaw: string,
): { ok: true; isFixed: boolean; dueDay: number | null } | { ok: false; error: string } {
  const isFixed =
    kind === "expense" &&
    (isFixedRaw === "1" || isFixedRaw === "on" || isFixedRaw === "true");

  if (!isFixed) {
    return { ok: true, isFixed: false, dueDay: null };
  }

  const trimmed = dueDayRaw.trim();
  if (trimmed === "") {
    return { ok: true, isFixed: true, dueDay: null };
  }

  if (!/^\d+$/.test(trimmed)) {
    return {
      ok: false,
      error: "Tanggal jatuh tempo harus berupa angka 1–31",
    };
  }

  return { ok: true, isFixed: true, dueDay: Number(trimmed) };
}

function toUserError(err: unknown): string {
  if (err instanceof ServiceError) {
    return err.message;
  }
  return "Terjadi kesalahan saat menyimpan kategori. Coba lagi.";
}

export async function createCategoryAction(
  _prevState: CategoryActionState,
  formData: FormData,
): Promise<CategoryActionState> {
  await requireSession();

  const parsed = categoryFormSchema.safeParse({
    name: formString(formData, "name"),
    kind: formString(formData, "kind"),
    group: formString(formData, "group"),
    aliases: formString(formData, "aliases"),
    monthlyBudgetRaw: formString(formData, "monthlyBudget"),
    isFixedRaw: formString(formData, "isFixed"),
    dueDayRaw: formString(formData, "dueDay"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data kategori tidak valid",
    };
  }

  const budgetResult = parseOptionalPositiveRupiah(
    parsed.data.monthlyBudgetRaw,
  );
  if (!budgetResult.ok) {
    return {
      ok: false,
      error: "Format anggaran bulanan tidak valid (contoh: 500k atau 500.000)",
    };
  }

  const fixedResult = parseFixedFields(
    parsed.data.kind,
    parsed.data.isFixedRaw,
    parsed.data.dueDayRaw,
  );
  if (!fixedResult.ok) {
    return { ok: false, error: fixedResult.error };
  }

  const group =
    parsed.data.kind === "expense"
      ? parsed.data.group === "needs" || parsed.data.group === "wants"
        ? parsed.data.group
        : null
      : null;

  try {
    createCategory(db, {
      name: parsed.data.name,
      kind: parsed.data.kind,
      group,
      aliases: parsed.data.aliases,
      monthlyBudget: parsed.data.kind === "expense" ? budgetResult.value : null,
      isFixed: fixedResult.isFixed,
      dueDay: fixedResult.dueDay,
    });
  } catch (err) {
    return { ok: false, error: toUserError(err) };
  }

  revalidatePath("/");
  revalidatePath("/categories");
  revalidatePath("/transactions");
  return { ok: true, message: "Kategori ditambahkan" };
}

export async function updateCategoryAction(
  categoryId: number,
  _prevState: CategoryActionState,
  formData: FormData,
): Promise<CategoryActionState> {
  await requireSession();

  const parsed = categoryFormSchema.safeParse({
    name: formString(formData, "name"),
    kind: formString(formData, "kind"),
    group: formString(formData, "group"),
    aliases: formString(formData, "aliases"),
    monthlyBudgetRaw: formString(formData, "monthlyBudget"),
    isFixedRaw: formString(formData, "isFixed"),
    dueDayRaw: formString(formData, "dueDay"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data kategori tidak valid",
    };
  }

  const budgetResult = parseOptionalPositiveRupiah(
    parsed.data.monthlyBudgetRaw,
  );
  if (!budgetResult.ok) {
    return {
      ok: false,
      error: "Format anggaran bulanan tidak valid (contoh: 500k atau 500.000)",
    };
  }

  const fixedResult = parseFixedFields(
    parsed.data.kind,
    parsed.data.isFixedRaw,
    parsed.data.dueDayRaw,
  );
  if (!fixedResult.ok) {
    return { ok: false, error: fixedResult.error };
  }

  const group =
    parsed.data.kind === "expense"
      ? parsed.data.group === "needs" || parsed.data.group === "wants"
        ? parsed.data.group
        : null
      : null;

  try {
    updateCategory(db, categoryId, {
      name: parsed.data.name,
      kind: parsed.data.kind,
      group,
      aliases: parsed.data.aliases,
      monthlyBudget: parsed.data.kind === "expense" ? budgetResult.value : null,
      isFixed: fixedResult.isFixed,
      dueDay: fixedResult.dueDay,
    });
  } catch (err) {
    return { ok: false, error: toUserError(err) };
  }

  revalidatePath("/");
  revalidatePath("/categories");
  revalidatePath("/transactions");
  return { ok: true, message: "Kategori diperbarui" };
}

export async function toggleArchiveCategoryAction(
  categoryId: number,
  archived: boolean,
): Promise<CategoryActionState> {
  await requireSession();

  try {
    archiveCategory(db, categoryId, archived);
  } catch (err) {
    return { ok: false, error: toUserError(err) };
  }

  revalidatePath("/");
  revalidatePath("/categories");
  revalidatePath("/transactions");
  return {
    ok: true,
    message: archived ? "Kategori diarsipkan" : "Kategori diaktifkan kembali",
  };
}
