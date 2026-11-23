ALTER TABLE `push_messages` ADD `expired` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `push_messages` ADD `errors` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `push_messages` ADD `completed_at` integer;