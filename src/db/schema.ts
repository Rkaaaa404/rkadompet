import { sql } from "drizzle-orm";
import {
  type AnySQLiteColumn,
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const accounts = sqliteTable(
  "accounts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull().unique(),
    kind: text("kind", {
      enum: ["bank", "ewallet", "cash", "liability", "investment"],
    }).notNull(),
    openingBalance: integer("opening_balance").notNull().default(0),
    openingDate: text("opening_date").notNull(),
    aliases: text("aliases").notNull().default("[]"),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  () => [
    check(
      "accounts_kind_check",
      sql`"kind" IN ('bank', 'ewallet', 'cash', 'liability', 'investment')`,
    ),
  ],
);

export const categories = sqliteTable(
  "categories",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull().unique(),
    kind: text("kind", { enum: ["expense", "income"] }).notNull(),
    group: text("group", { enum: ["needs", "wants"] }),
    aliases: text("aliases").notNull().default("[]"),
    monthlyBudget: integer("monthly_budget"),
    isFixed: integer("is_fixed", { mode: "boolean" }).notNull().default(false),
    dueDay: integer("due_day"),
    archived: integer("archived", { mode: "boolean" }).notNull().default(false),
  },
  () => [
    check("categories_kind_check", sql`"kind" IN ('expense', 'income')`),
    check(
      "categories_group_check",
      sql`"group" IS NULL OR "group" IN ('needs', 'wants')`,
    ),
    check(
      "categories_kind_group_check",
      sql`("kind" = 'expense' AND "group" IS NOT NULL) OR ("kind" = 'income' AND "group" IS NULL)`,
    ),
    check(
      "categories_monthly_budget_check",
      sql`"monthly_budget" IS NULL OR "monthly_budget" >= 0`,
    ),
  ],
);

export const transactions = sqliteTable(
  "transactions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    occurredOn: text("occurred_on").notNull(),
    type: text("type", {
      enum: ["income", "expense", "transfer", "refund", "adjustment"],
    }).notNull(),
    amount: integer("amount").notNull(),
    accountId: integer("account_id")
      .notNull()
      .references(() => accounts.id),
    toAccountId: integer("to_account_id").references(() => accounts.id),
    categoryId: integer("category_id").references(() => categories.id),
    note: text("note").notNull().default(""),
    source: text("source", { enum: ["web", "telegram"] })
      .notNull()
      .default("web"),
    parentId: integer("parent_id").references(
      (): AnySQLiteColumn => transactions.id,
      { onDelete: "cascade" },
    ),
    telegramUpdateId: integer("telegram_update_id").unique(),
    reviewedAt: text("reviewed_at"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    check(
      "transactions_type_check",
      sql`"type" IN ('income', 'expense', 'transfer', 'refund', 'adjustment')`,
    ),
    check("transactions_source_check", sql`"source" IN ('web', 'telegram')`),
    check(
      "transactions_transfer_check",
      sql`"type" <> 'transfer' OR ("to_account_id" IS NOT NULL AND "to_account_id" <> "account_id" AND "category_id" IS NULL AND "amount" > 0)`,
    ),
    check(
      "transactions_categorized_check",
      sql`"type" NOT IN ('income', 'expense', 'refund') OR ("to_account_id" IS NULL AND "category_id" IS NOT NULL AND "amount" > 0)`,
    ),
    check(
      "transactions_adjustment_check",
      sql`"type" <> 'adjustment' OR ("to_account_id" IS NULL AND "category_id" IS NULL AND "amount" <> 0)`,
    ),
    index("transactions_occurred_on_idx").on(table.occurredOn),
    index("transactions_account_id_idx").on(table.accountId),
    index("transactions_to_account_id_idx").on(table.toAccountId),
    index("transactions_category_id_idx").on(table.categoryId),
  ],
);

export const devices = sqliteTable(
  "devices",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    deviceType: text("device_type").notNull(),
    brandModel: text("brand_model").notNull().default(""),
    serial: text("serial").notNull().default(""),
    purchaseDate: text("purchase_date"),
    purchasePrice: integer("purchase_price"),
    estimatedValue: integer("estimated_value"),
    location: text("location").notNull().default(""),
    status: text("status", {
      enum: ["in_use", "stored", "lent", "lost", "sold"],
    })
      .notNull()
      .default("in_use"),
    lentTo: text("lent_to").notNull().default(""),
    lastSeenAt: text("last_seen_at"),
    notes: text("notes").notNull().default(""),
    createdAt: text("created_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  () => [
    check(
      "devices_estimated_value_check",
      sql`"estimated_value" IS NULL OR "estimated_value" >= 0`,
    ),
    check(
      "devices_status_check",
      sql`"status" IN ('in_use', 'stored', 'lent', 'lost', 'sold')`,
    ),
  ],
);

export const investmentValuations = sqliteTable(
  "investment_valuations",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    accountId: integer("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "restrict" }),
    valuedOn: text("valued_on").notNull(),
    assetClass: text("asset_class", {
      enum: ["saham_us", "saham_id", "kripto", "emas", "lainnya"],
    }).notNull(),
    value: integer("value").notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    check(
      "investment_valuations_asset_class_check",
      sql`"asset_class" IN ('saham_us', 'saham_id', 'kripto', 'emas', 'lainnya')`,
    ),
    check("investment_valuations_value_check", sql`"value" >= 0`),
    uniqueIndex("investment_valuations_account_date_class_unique").on(
      table.accountId,
      table.valuedOn,
      table.assetClass,
    ),
    index("investment_valuations_account_date_idx").on(
      table.accountId,
      table.valuedOn,
    ),
  ],
);

export const appSettings = sqliteTable(
  "app_settings",
  {
    id: integer("id").primaryKey(),
    monthlyAllowance: integer("monthly_allowance").notNull().default(3_000_000),
    savingsFloor: integer("savings_floor").notNull().default(1_000_000),
    allowanceCategoryId: integer("allowance_category_id").references(
      () => categories.id,
      { onDelete: "set null" },
    ),
  },
  () => [
    check("app_settings_id_check", sql`"id" = 1`),
    check(
      "app_settings_monthly_allowance_check",
      sql`"monthly_allowance" >= 0`,
    ),
    check("app_settings_savings_floor_check", sql`"savings_floor" >= 0`),
  ],
);

export type Account = typeof accounts.$inferSelect;
export type NewAccount = typeof accounts.$inferInsert;
export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
export type Transaction = typeof transactions.$inferSelect;
export type NewTransaction = typeof transactions.$inferInsert;
export type Device = typeof devices.$inferSelect;
export type NewDevice = typeof devices.$inferInsert;
export type InvestmentValuation = typeof investmentValuations.$inferSelect;
export type NewInvestmentValuation = typeof investmentValuations.$inferInsert;
export type AppSettings = typeof appSettings.$inferSelect;
export type NewAppSettings = typeof appSettings.$inferInsert;
