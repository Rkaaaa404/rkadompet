CREATE TABLE `app_settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`monthly_allowance` integer DEFAULT 3000000 NOT NULL,
	`savings_floor` integer DEFAULT 1000000 NOT NULL,
	`allowance_category_id` integer,
	FOREIGN KEY (`allowance_category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "app_settings_id_check" CHECK("id" = 1),
	CONSTRAINT "app_settings_monthly_allowance_check" CHECK("monthly_allowance" >= 0),
	CONSTRAINT "app_settings_savings_floor_check" CHECK("savings_floor" >= 0)
);
--> statement-breakpoint
ALTER TABLE `categories` ADD `is_fixed` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `categories` ADD `due_day` integer;--> statement-breakpoint
ALTER TABLE `transactions` ADD `reviewed_at` text;
--> statement-breakpoint
UPDATE transactions SET reviewed_at = created_at WHERE reviewed_at IS NULL;
--> statement-breakpoint
INSERT OR IGNORE INTO app_settings (id) VALUES (1);
