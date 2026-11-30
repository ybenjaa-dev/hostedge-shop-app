CREATE TABLE `product_angles` (
	`id` text PRIMARY KEY NOT NULL,
	`product_id` text NOT NULL,
	`lab_item_id` text,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`content` text DEFAULT '{}' NOT NULL,
	`image_order` text DEFAULT '[]' NOT NULL,
	`brief` text DEFAULT '{}' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `product_angles_slug_idx` ON `product_angles` (`slug`);--> statement-breakpoint
CREATE INDEX `product_angles_product_idx` ON `product_angles` (`product_id`);--> statement-breakpoint
ALTER TABLE `orders` ADD `angle_id` text;