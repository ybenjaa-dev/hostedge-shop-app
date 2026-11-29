CREATE TABLE `lab_ads` (
	`id` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`library_id` text DEFAULT '' NOT NULL,
	`url` text DEFAULT '' NOT NULL,
	`advertiser` text DEFAULT '' NOT NULL,
	`page_id` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'unknown' NOT NULL,
	`start_date` text,
	`end_date` text,
	`last_seen` text,
	`platforms` text DEFAULT '[]' NOT NULL,
	`countries` text DEFAULT '[]' NOT NULL,
	`duplicates` integer DEFAULT 1 NOT NULL,
	`primary_text` text DEFAULT '' NOT NULL,
	`headline` text DEFAULT '' NOT NULL,
	`cta` text DEFAULT '' NOT NULL,
	`landing_url` text DEFAULT '' NOT NULL,
	`media_url` text DEFAULT '' NOT NULL,
	`landing_title` text DEFAULT '' NOT NULL,
	`landing_image` text DEFAULT '' NOT NULL,
	`landing_price` text DEFAULT '' NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `lab_ads_item_idx` ON `lab_ads` (`item_id`);--> statement-breakpoint
CREATE TABLE `lab_notes` (
	`id` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`type` text DEFAULT 'research' NOT NULL,
	`title` text DEFAULT '' NOT NULL,
	`body` text DEFAULT '' NOT NULL,
	`tags` text DEFAULT '[]' NOT NULL,
	`pinned` integer DEFAULT 0 NOT NULL,
	`author` text DEFAULT '' NOT NULL,
	`author_kind` text DEFAULT 'user' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `lab_notes_item_idx` ON `lab_notes` (`item_id`,`updated_at`);--> statement-breakpoint
ALTER TABLE `lab_items` ADD `scorecard` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `lab_items` ADD `archived_at` integer;