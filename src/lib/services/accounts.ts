import { asc, eq, or } from "drizzle-orm";
import { z } from "zod";
import type { AppDatabase } from "@/db";
import {
  accounts,
  investmentValuations,
  transactions,
  type Account,
} from "@/db/schema";
import { isValidCalendarDate } from "@/lib/dates";
import type { AccountKind } from "@/lib/ledger";
import { isUniqueConstraintError, ServiceError } from "./errors";

export function parseAliases(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(",")) {
    const cleaned = part.trim().toLowerCase();
    if (cleaned && !seen.has(cleaned)) {
      seen.add(cleaned);
      result.push(cleaned);
    }
  }
  return result;
}

export function formatAliases(aliasesJson: string): string {
  try {
    const parsed = JSON.parse(aliasesJson);
    if (Array.isArray(parsed)) {
      return parsed.filter((x): x is string => typeof x === "string").join(", ");
    }
  } catch {
    // ignore malformed json
  }
  return "";
}

const accountInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama akun wajib diisi")
    .max(60, "Nama akun terlalu panjang"),
  kind: z.enum(["bank", "ewallet", "cash", "liability", "investment"], {
    message: "Jenis akun tidak valid",
  }),
  openingBalance: z
    .number()
    .int("Saldo awal harus bilangan bulat")
    .min(0, "Saldo awal tidak boleh negatif"),
  openingDate: z
    .string()
    .refine(isValidCalendarDate, "Tanggal mulai tidak valid"),
  aliases: z.string().default(""),
  active: z.boolean().optional(),
});

export type AccountFormInput = z.input<typeof accountInputSchema>;

function normalizeOpeningBalance(kind: AccountKind, amount: number): number {
  if (kind === "liability") {
    return amount === 0 ? 0 : -Math.abs(amount);
  }
  return Math.abs(amount);
}

export function listAccounts(db: AppDatabase): Account[] {
  return db
    .select()
    .from(accounts)
    .orderBy(asc(accounts.id))
    .all();
}

export function getAccountById(
  db: AppDatabase,
  id: number,
): Account | undefined {
  return db.select().from(accounts).where(eq(accounts.id, id)).get();
}

export function createAccount(
  db: AppDatabase,
  input: AccountFormInput,
): Account {
  const parsed = accountInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new ServiceError(
      parsed.error.issues[0]?.message ?? "Data akun tidak valid",
    );
  }

  const data = parsed.data;
  const aliasesJson = JSON.stringify(parseAliases(data.aliases));
  const storedOpeningBalance = normalizeOpeningBalance(
    data.kind,
    data.openingBalance,
  );

  try {
    const [created] = db
      .insert(accounts)
      .values({
        name: data.name,
        kind: data.kind,
        openingBalance: storedOpeningBalance,
        openingDate: data.openingDate,
        aliases: aliasesJson,
        active: data.active ?? true,
      })
      .returning()
      .all();

    return created;
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new ServiceError("Nama akun sudah digunakan");
    }
    throw err;
  }
}

export function updateAccount(
  db: AppDatabase,
  id: number,
  input: AccountFormInput,
): Account {
  const existing = getAccountById(db, id);
  if (!existing) {
    throw new ServiceError("Akun tidak ditemukan");
  }

  const parsed = accountInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new ServiceError(
      parsed.error.issues[0]?.message ?? "Data akun tidak valid",
    );
  }

  const data = parsed.data;

  if (
    existing.kind !== data.kind &&
    (existing.kind === "investment" || data.kind === "investment")
  ) {
    const linkedTxn = db
      .select({ id: transactions.id })
      .from(transactions)
      .where(
        or(eq(transactions.accountId, id), eq(transactions.toAccountId, id)),
      )
      .limit(1)
      .get();
    const linkedValuation = db
      .select({ id: investmentValuations.id })
      .from(investmentValuations)
      .where(eq(investmentValuations.accountId, id))
      .limit(1)
      .get();

    if (linkedTxn || linkedValuation) {
      throw new ServiceError(
        "Jenis akun tidak bisa diubah ke atau dari investasi karena sudah memiliki transaksi atau riwayat nilai",
      );
    }
  }

  const aliasesJson = JSON.stringify(parseAliases(data.aliases));
  const storedOpeningBalance = normalizeOpeningBalance(
    data.kind,
    data.openingBalance,
  );

  try {
    const [updated] = db
      .update(accounts)
      .set({
        name: data.name,
        kind: data.kind,
        openingBalance: storedOpeningBalance,
        openingDate: data.openingDate,
        aliases: aliasesJson,
        active: data.active ?? existing.active,
      })
      .where(eq(accounts.id, id))
      .returning()
      .all();

    return updated;
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new ServiceError("Nama akun sudah digunakan");
    }
    throw err;
  }
}

export function deleteOrDeactivateAccount(
  db: AppDatabase,
  id: number,
): { action: "deleted" | "deactivated" } {
  const existing = getAccountById(db, id);
  if (!existing) {
    throw new ServiceError("Akun tidak ditemukan");
  }

  const linkedTxn = db
    .select({ id: transactions.id })
    .from(transactions)
    .where(
      or(eq(transactions.accountId, id), eq(transactions.toAccountId, id)),
    )
    .limit(1)
    .get();

  const linkedValuation = db
    .select({ id: investmentValuations.id })
    .from(investmentValuations)
    .where(eq(investmentValuations.accountId, id))
    .limit(1)
    .get();

  if (!linkedTxn && !linkedValuation) {
    db.delete(accounts).where(eq(accounts.id, id)).run();
    return { action: "deleted" };
  }

  db.update(accounts)
    .set({ active: false })
    .where(eq(accounts.id, id))
    .run();
  return { action: "deactivated" };
}
