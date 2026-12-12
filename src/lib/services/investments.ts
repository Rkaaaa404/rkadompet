import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import type { AppDatabase } from "@/db";
import { accounts, investmentValuations } from "@/db/schema";
import { isValidCalendarDate } from "@/lib/dates";
import { ASSET_CLASSES, type AssetClass } from "@/lib/ledger";
import { todayJakarta } from "@/lib/money";
import { ServiceError } from "./errors";

export interface InvestmentSnapshotRow {
  assetClass: AssetClass;
  value: number;
}

export interface InvestmentSnapshot {
  valuedOn: string;
  rows: InvestmentSnapshotRow[];
  total: number;
}

const optionalNonNegInt = z
  .number()
  .int("Nilai harus bilangan bulat")
  .min(0, "Nilai tidak boleh negatif")
  .nullable()
  .optional();

const snapshotValuesSchema = z
  .object({
    saham_us: optionalNonNegInt,
    saham_id: optionalNonNegInt,
    kripto: optionalNonNegInt,
    emas: optionalNonNegInt,
    lainnya: optionalNonNegInt,
  })
  .strict();

const saveSnapshotSchema = z.object({
  accountId: z.number().int().positive("Akun tidak valid"),
  valuedOn: z
    .string()
    .refine(isValidCalendarDate, "Tanggal penilaian tidak valid"),
  values: snapshotValuesSchema,
});

const deleteSnapshotSchema = z.object({
  accountId: z.number().int().positive("Akun tidak valid"),
  valuedOn: z
    .string()
    .refine(isValidCalendarDate, "Tanggal penilaian tidak valid"),
});

export type SnapshotValuesInput = Partial<
  Record<AssetClass, number | null | undefined>
>;

export function listSnapshots(
  db: AppDatabase,
  accountId: number,
): InvestmentSnapshot[] {
  const rows = db
    .select()
    .from(investmentValuations)
    .where(eq(investmentValuations.accountId, accountId))
    .orderBy(desc(investmentValuations.valuedOn))
    .all();

  const grouped = new Map<string, InvestmentSnapshotRow[]>();
  for (const row of rows) {
    const list = grouped.get(row.valuedOn) ?? [];
    list.push({ assetClass: row.assetClass, value: row.value });
    grouped.set(row.valuedOn, list);
  }

  const snapshots: InvestmentSnapshot[] = [];
  for (const [valuedOn, items] of grouped.entries()) {
    items.sort(
      (a, b) =>
        ASSET_CLASSES.indexOf(a.assetClass) -
        ASSET_CLASSES.indexOf(b.assetClass),
    );
    let total = 0;
    for (const item of items) {
      total += item.value;
    }
    snapshots.push({ valuedOn, rows: items, total });
  }

  return snapshots;
}

export function saveSnapshot(
  db: AppDatabase,
  accountId: number,
  valuedOn: string,
  values: SnapshotValuesInput,
  today: string = todayJakarta(),
): InvestmentSnapshot {
  const parsed = saveSnapshotSchema.safeParse({ accountId, valuedOn, values });
  if (!parsed.success) {
    throw new ServiceError(
      parsed.error.issues[0]?.message ?? "Data penilaian tidak valid",
    );
  }

  const account = db
    .select()
    .from(accounts)
    .where(eq(accounts.id, parsed.data.accountId))
    .get();

  if (!account) {
    throw new ServiceError("Akun tidak ditemukan");
  }
  if (account.kind !== "investment") {
    throw new ServiceError("Update nilai hanya berlaku untuk akun investasi");
  }
  if (parsed.data.valuedOn > today) {
    throw new ServiceError("Tanggal penilaian tidak boleh di masa depan");
  }
  if (parsed.data.valuedOn < account.openingDate) {
    throw new ServiceError(
      `Tanggal penilaian tidak boleh lebih awal dari tanggal mulai akun (${account.openingDate})`,
    );
  }

  const rowsToInsert: InvestmentSnapshotRow[] = [];
  let total = 0;
  for (const assetClass of ASSET_CLASSES) {
    const val = parsed.data.values[assetClass];
    if (val !== null && val !== undefined && val > 0) {
      rowsToInsert.push({ assetClass, value: val });
      total += val;
    }
  }

  if (rowsToInsert.length === 0) {
    throw new ServiceError(
      "Isi minimal satu kelas aset dengan nilai lebih dari Rp 0",
    );
  }

  db.transaction((tx) => {
    tx.delete(investmentValuations)
      .where(
        and(
          eq(investmentValuations.accountId, parsed.data.accountId),
          eq(investmentValuations.valuedOn, parsed.data.valuedOn),
        ),
      )
      .run();

    for (const row of rowsToInsert) {
      tx.insert(investmentValuations)
        .values({
          accountId: parsed.data.accountId,
          valuedOn: parsed.data.valuedOn,
          assetClass: row.assetClass,
          value: row.value,
        })
        .run();
    }
  });

  return {
    valuedOn: parsed.data.valuedOn,
    rows: rowsToInsert,
    total,
  };
}

export function deleteSnapshot(
  db: AppDatabase,
  accountId: number,
  valuedOn: string,
): void {
  const parsed = deleteSnapshotSchema.safeParse({ accountId, valuedOn });
  if (!parsed.success) {
    throw new ServiceError(
      parsed.error.issues[0]?.message ?? "Data snapshot tidak valid",
    );
  }

  const account = db
    .select()
    .from(accounts)
    .where(eq(accounts.id, parsed.data.accountId))
    .get();

  if (!account) {
    throw new ServiceError("Akun tidak ditemukan");
  }
  if (account.kind !== "investment") {
    throw new ServiceError("Snapshot hanya berlaku untuk akun investasi");
  }

  const res = db
    .delete(investmentValuations)
    .where(
      and(
        eq(investmentValuations.accountId, parsed.data.accountId),
        eq(investmentValuations.valuedOn, parsed.data.valuedOn),
      ),
    )
    .run();

  if (res.changes === 0) {
    throw new ServiceError("Snapshot pada tanggal tersebut tidak ditemukan");
  }
}
