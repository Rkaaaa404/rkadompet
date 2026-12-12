import { eq } from "drizzle-orm";
import { z } from "zod";
import type { AppDatabase } from "@/db";
import { appSettings, categories } from "@/db/schema";
import type { AllowanceSettings } from "@/lib/ledger";
import { ServiceError } from "./errors";

const DEFAULT_SETTINGS: AllowanceSettings = {
  monthlyAllowance: 3_000_000,
  savingsFloor: 1_000_000,
  allowanceCategoryId: null,
};

const settingsInputSchema = z.object({
  monthlyAllowance: z
    .number({ message: "Uang bulanan harus berupa angka" })
    .int("Uang bulanan harus bilangan bulat")
    .min(0, "Uang bulanan tidak boleh negatif"),
  savingsFloor: z
    .number({ message: "Minimal disisihkan harus berupa angka" })
    .int("Minimal disisihkan harus bilangan bulat")
    .min(0, "Minimal disisihkan tidak boleh negatif"),
  allowanceCategoryId: z
    .number({ message: "Kategori kiriman tidak valid" })
    .int("Kategori kiriman tidak valid")
    .positive("Kategori kiriman tidak valid")
    .nullable()
    .optional()
    .transform((v) => v ?? null),
});

export function getSettings(db: AppDatabase): AllowanceSettings {
  let row = db
    .select()
    .from(appSettings)
    .where(eq(appSettings.id, 1))
    .get();

  if (!row) {
    db.insert(appSettings).values({ id: 1 }).onConflictDoNothing().run();
    row = db
      .select()
      .from(appSettings)
      .where(eq(appSettings.id, 1))
      .get();
  }

  if (!row) {
    return { ...DEFAULT_SETTINGS };
  }

  return {
    monthlyAllowance: row.monthlyAllowance,
    savingsFloor: row.savingsFloor,
    allowanceCategoryId: row.allowanceCategoryId,
  };
}

export function updateSettings(
  db: AppDatabase,
  input: unknown,
): AllowanceSettings {
  const parsed = settingsInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new ServiceError(
      parsed.error.issues[0]?.message ?? "Data pengaturan tidak valid",
    );
  }

  const data = parsed.data;

  if (data.allowanceCategoryId !== null) {
    const cat = db
      .select()
      .from(categories)
      .where(eq(categories.id, data.allowanceCategoryId))
      .get();

    if (!cat) {
      throw new ServiceError("Kategori kiriman tidak ditemukan");
    }
    if (cat.kind !== "income") {
      throw new ServiceError(
        "Kategori kiriman harus berupa kategori pemasukan",
      );
    }
    if (cat.archived) {
      throw new ServiceError(
        "Kategori kiriman yang diarsipkan tidak dapat dipilih",
      );
    }
  }

  const [updated] = db
    .insert(appSettings)
    .values({
      id: 1,
      monthlyAllowance: data.monthlyAllowance,
      savingsFloor: data.savingsFloor,
      allowanceCategoryId: data.allowanceCategoryId,
    })
    .onConflictDoUpdate({
      target: appSettings.id,
      set: {
        monthlyAllowance: data.monthlyAllowance,
        savingsFloor: data.savingsFloor,
        allowanceCategoryId: data.allowanceCategoryId,
      },
    })
    .returning()
    .all();

  return {
    monthlyAllowance: updated.monthlyAllowance,
    savingsFloor: updated.savingsFloor,
    allowanceCategoryId: updated.allowanceCategoryId,
  };
}
