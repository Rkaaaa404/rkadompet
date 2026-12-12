CREATE TABLE `accounts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`opening_balance` integer DEFAULT 0 NOT NULL,
	`opening_date` text NOT NULL,
	`aliases` text DEFAULT '[]' NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "accounts_kind_check" CHECK("kind" IN ('bank', 'ewallet', 'cash', 'liability'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_name_unique` ON `accounts` (`name`);--> statement-breakpoint
CREATE TABLE `categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`group` text,
	`aliases` text DEFAULT '[]' NOT NULL,
	`monthly_budget` integer,
	`archived` integer DEFAULT false NOT NULL,
	CONSTRAINT "categories_kind_check" CHECK("kind" IN ('expense', 'income')),
	CONSTRAINT "categories_group_check" CHECK("group" IS NULL OR "group" IN ('needs', 'wants')),
	CONSTRAINT "categories_kind_group_check" CHECK(("kind" = 'expense' AND "group" IS NOT NULL) OR ("kind" = 'income' AND "group" IS NULL)),
	CONSTRAINT "categories_monthly_budget_check" CHECK("monthly_budget" IS NULL OR "monthly_budget" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_name_unique` ON `categories` (`name`);--> statement-breakpoint
CREATE TABLE `devices` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`device_type` text NOT NULL,
	`brand_model` text DEFAULT '' NOT NULL,
	`serial` text DEFAULT '' NOT NULL,
	`purchase_date` text,
	`purchase_price` integer,
	`estimated_value` integer,
	`location` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'in_use' NOT NULL,
	`lent_to` text DEFAULT '' NOT NULL,
	`last_seen_at` text,
	`notes` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "devices_estimated_value_check" CHECK("estimated_value" IS NULL OR "estimated_value" >= 0),
	CONSTRAINT "devices_status_check" CHECK("status" IN ('in_use', 'stored', 'lent', 'lost', 'sold'))
);
--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`occurred_on` text NOT NULL,
	`type` text NOT NULL,
	`amount` integer NOT NULL,
	`account_id` integer NOT NULL,
	`to_account_id` integer,
	`category_id` integer,
	`note` text DEFAULT '' NOT NULL,
	`source` text DEFAULT 'web' NOT NULL,
	`parent_id` integer,
	`telegram_update_id` integer,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`parent_id`) REFERENCES `transactions`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "transactions_type_check" CHECK("type" IN ('income', 'expense', 'transfer', 'refund', 'adjustment')),
	CONSTRAINT "transactions_source_check" CHECK("source" IN ('web', 'telegram')),
	CONSTRAINT "transactions_transfer_check" CHECK("type" <> 'transfer' OR ("to_account_id" IS NOT NULL AND "to_account_id" <> "account_id" AND "category_id" IS NULL AND "amount" > 0)),
	CONSTRAINT "transactions_categorized_check" CHECK("type" NOT IN ('income', 'expense', 'refund') OR ("to_account_id" IS NULL AND "category_id" IS NOT NULL AND "amount" > 0)),
	CONSTRAINT "transactions_adjustment_check" CHECK("type" <> 'adjustment' OR ("to_account_id" IS NULL AND "category_id" IS NULL AND "amount" <> 0))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `transactions_telegram_update_id_unique` ON `transactions` (`telegram_update_id`);--> statement-breakpoint
CREATE INDEX `transactions_occurred_on_idx` ON `transactions` (`occurred_on`);--> statement-breakpoint
CREATE INDEX `transactions_account_id_idx` ON `transactions` (`account_id`);--> statement-breakpoint
CREATE INDEX `transactions_to_account_id_idx` ON `transactions` (`to_account_id`);--> statement-breakpoint
CREATE INDEX `transactions_category_id_idx` ON `transactions` (`category_id`);