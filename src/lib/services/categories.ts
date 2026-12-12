import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import type { AppDatabase } from "@/db";
import { categories, type Category } from "@/db/schema";
import { parseAliases } from "./accounts";
import { isUniqueConstraintError, ServiceError } from "./errors";

const categoryInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Nama kategori wajib diisi")
      .max(60, "Nama kategori terlalu panjang"),
    kind: z.enum(["expense", "income"], {
      message: "Jenis kategori tidak valid",
    }),
    group: z.enum(["needs", "wants"]).nullable().optional(),
    aliases: z.string().default(""),
    monthlyBudget: z
      .number()
      .int("Anggaran bulanan harus bilangan bulat")
      .min(0, "Anggaran bulanan tidak boleh negatif")
      .nullable()
      .optional(),
    isFixed: z.boolean().optional().default(false),
    dueDay: z
      .number({ message: "Tanggal jatuh tempo harus berupa angka 1–31" })
      .int("Tanggal jatuh tempo harus bilangan bulat")
      .min(1, "Tanggal jatuh tempo harus antara 1 sampai 31")
      .max(31, "Tanggal jatuh tempo harus antara 1 sampai 31")
      .nullable()
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.kind === "expense" && !data.group) {
      ctx.addIssue({
        code: "custom",
        path: ["group"],
        message: "Kelompok (Kebutuhan/Keinginan) wajib dipilih untuk pengeluaran",
      });
    }
    if (data.kind !== "expense" && data.isFixed) {
      ctx.addIssue({
        code: "custom",
        path: ["isFixed"],
        message: "Tagihan tetap hanya berlaku untuk kategori pengeluaran",
      });
    }
    if (!data.isFixed && data.dueDay !== undefined && data.dueDay !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["dueDay"],
        message: "Tanggal jatuh tempo hanya berlaku untuk tagihan tetap",
      });
    }
  });

export type CategoryFormInput = z.input<typeof categoryInputSchema>;

export function listCategories(db: AppDatabase): Category[] {
  return db
    .select()
    .from(categories)
    .orderBy(asc(categories.kind), asc(categories.id))
    .all();
}

export function getCategoryById(
  db: AppDatabase,
  id: number,
): Category | undefined {
  return db.select().from(categories).where(eq(categories.id, id)).get();
}

export function createCategory(
  db: AppDatabase,
  input: CategoryFormInput,
): Category {
  const parsed = categoryInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new ServiceError(
      parsed.error.issues[0]?.message ?? "Data kategori tidak valid",
    );
  }

  const data = parsed.data;
  const group = data.kind === "expense" ? (data.group ?? null) : null;
  const monthlyBudget =
    data.kind === "expense" ? (data.monthlyBudget ?? null) : null;
  const isFixed = data.kind === "expense" ? data.isFixed : false;
  const dueDay = isFixed ? (data.dueDay ?? null) : null;
  const aliasesJson = JSON.stringify(parseAliases(data.aliases));

  try {
    const [created] = db
      .insert(categories)
      .values({
        name: data.name,
        kind: data.kind,
        group,
        aliases: aliasesJson,
        monthlyBudget,
        isFixed,
        dueDay,
        archived: false,
      })
      .returning()
      .all();

    return created;
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new ServiceError("Nama kategori sudah digunakan");
    }
    throw err;
  }
}

export function updateCategory(
  db: AppDatabase,
  id: number,
  input: CategoryFormInput,
): Category {
  const existing = getCategoryById(db, id);
  if (!existing) {
    throw new ServiceError("Kategori tidak ditemukan");
  }

  const parsed = categoryInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new ServiceError(
      parsed.error.issues[0]?.message ?? "Data kategori tidak valid",
    );
  }

  const data = parsed.data;
  const group = data.kind === "expense" ? (data.group ?? null) : null;
  const monthlyBudget =
    data.kind === "expense" ? (data.monthlyBudget ?? null) : null;
  const isFixed = data.kind === "expense" ? data.isFixed : false;
  const dueDay = isFixed ? (data.dueDay ?? null) : null;
  const aliasesJson = JSON.stringify(parseAliases(data.aliases));

  try {
    const [updated] = db
      .update(categories)
      .set({
        name: data.name,
        kind: data.kind,
        group,
        aliases: aliasesJson,
        monthlyBudget,
        isFixed,
        dueDay,
      })
      .where(eq(categories.id, id))
      .returning()
      .all();

    return updated;
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new ServiceError("Nama kategori sudah digunakan");
    }
    throw err;
  }
}

export function archiveCategory(
  db: AppDatabase,
  id: number,
  archived = true,
): Category {
  const existing = getCategoryById(db, id);
  if (!existing) {
    throw new ServiceError("Kategori tidak ditemukan");
  }

  const [updated] = db
    .update(categories)
    .set({ archived })
    .where(eq(categories.id, id))
    .returning()
    .all();

  return updated;
}
