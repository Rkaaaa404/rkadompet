import { z } from "zod";

function isRealCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

const occurredOnSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format")
  .refine(isRealCalendarDate, "Date must be a valid calendar date");

const positiveIntId = z.number().int().positive();
const positiveAmount = z.number().int().positive();
const nonzeroAmount = z
  .number()
  .int()
  .refine((n) => n !== 0, "Adjustment amount must be non-zero");

const baseFields = {
  occurredOn: occurredOnSchema,
  accountId: positiveIntId,
  note: z.string().default(""),
  source: z.enum(["web", "telegram"]).default("web"),
  parentId: positiveIntId.nullable().optional(),
  telegramUpdateId: z.number().int().nullable().optional(),
};

const incomeSchema = z.object({
  ...baseFields,
  type: z.literal("income"),
  amount: positiveAmount,
  categoryId: positiveIntId,
  toAccountId: z.null().optional(),
});

const expenseSchema = z.object({
  ...baseFields,
  type: z.literal("expense"),
  amount: positiveAmount,
  categoryId: positiveIntId,
  toAccountId: z.null().optional(),
});

const refundSchema = z.object({
  ...baseFields,
  type: z.literal("refund"),
  amount: positiveAmount,
  categoryId: positiveIntId,
  toAccountId: z.null().optional(),
});

const transferSchema = z.object({
  ...baseFields,
  type: z.literal("transfer"),
  amount: positiveAmount,
  toAccountId: positiveIntId,
  categoryId: z.null().optional(),
});

const adjustmentSchema = z.object({
  ...baseFields,
  type: z.literal("adjustment"),
  amount: nonzeroAmount,
  toAccountId: z.null().optional(),
  categoryId: z.null().optional(),
});

export const transactionInput = z
  .discriminatedUnion("type", [
    incomeSchema,
    expenseSchema,
    refundSchema,
    transferSchema,
    adjustmentSchema,
  ])
  .refine(
    (data) => data.type !== "transfer" || data.toAccountId !== data.accountId,
    {
      path: ["toAccountId"],
      message: "Transfer destination account must differ from source account",
    },
  );

export type TransactionInput = z.infer<typeof transactionInput>;
