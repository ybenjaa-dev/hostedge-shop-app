CREATE TABLE `api_tokens` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`token_hash` text NOT NULL,
	`hint` text DEFAULT '' NOT NULL,
	`scopes` text DEFAULT 'read' NOT NULL,
	`expires_at` integer,
	`revoked_at` integer,
	`last_used_at` integer,
	`created_by` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `api_tokens_hash_idx` ON `api_tokens` (`token_hash`);--> statement-breakpoint
CREATE TABLE `lab_assets` (
	`id` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`kind` text NOT NULL,
	`ref` text NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `lab_assets_item_idx` ON `lab_assets` (`item_id`);--> statement-breakpoint
CREATE TABLE `lab_creatives` (
	`id` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`hook` text DEFAULT '' NOT NULL,
	`primary_text` text DEFAULT '' NOT NULL,
	`headline` text DEFAULT '' NOT NULL,
	`cta` text DEFAULT '' NOT NULL,
	`language` text DEFAULT 'darija' NOT NULL,
	`platform` text DEFAULT 'facebook' NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `lab_creatives_item_idx` ON `lab_creatives` (`item_id`);--> statement-breakpoint
CREATE TABLE `lab_items` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`niche` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'idea' NOT NULL,
	`priority` integer DEFAULT 2 NOT NULL,
	`start_date` text,
	`end_date` text,
	`notes` text DEFAULT '' NOT NULL,
	`checklist` text DEFAULT '[]' NOT NULL,
	`economics` text DEFAULT '{}' NOT NULL,
	`product_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `lab_items_status_idx` ON `lab_items` (`status`,`updated_at`);--> statement-breakpoint
CREATE TABLE `lab_links` (
	`id` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`type` text NOT NULL,
	`url` text NOT NULL,
	`label` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `lab_links_item_idx` ON `lab_links` (`item_id`);--> statement-breakpoint
CREATE TABLE `lab_results` (
	`id` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`date` text NOT NULL,
	`spend` integer DEFAULT 0 NOT NULL,
	`leads` integer DEFAULT 0 NOT NULL,
	`confirmed` integer DEFAULT 0 NOT NULL,
	`delivered` integer DEFAULT 0 NOT NULL,
	`returned` integer DEFAULT 0 NOT NULL,
	`revenue` integer DEFAULT 0 NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `lab_results_item_idx` ON `lab_results` (`item_id`,`date`);