CREATE TABLE `investment_valuations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`account_id` integer NOT NULL,
	`valued_on` text NOT NULL,
	`asset_class` text NOT NULL,
	`value` integer NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "investment_valuations_asset_class_check" CHECK("asset_class" IN ('saham_us', 'saham_id', 'kripto', 'emas', 'lainnya')),
	CONSTRAINT "investment_valuations_value_check" CHECK("value" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `investment_valuations_account_date_class_unique` ON `investment_valuations` (`account_id`,`valued_on`,`asset_class`);--> statement-breakpoint
CREATE INDEX `investment_valuations_account_date_idx` ON `investment_valuations` (`account_id`,`valued_on`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_accounts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`opening_balance` integer DEFAULT 0 NOT NULL,
	`opening_date` text NOT NULL,
	`aliases` text DEFAULT '[]' NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "accounts_kind_check" CHECK("kind" IN ('bank', 'ewallet', 'cash', 'liability', 'investment'))
);
--> statement-breakpoint
INSERT INTO `__new_accounts`("id", "name", "kind", "opening_balance", "opening_date", "aliases", "active", "created_at") SELECT "id", "name", "kind", "opening_balance", "opening_date", "aliases", "active", "created_at" FROM `accounts`;--> statement-breakpoint
DROP TABLE `accounts`;--> statement-breakpoint
ALTER TABLE `__new_accounts` RENAME TO `accounts`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_name_unique` ON `accounts` (`name`);