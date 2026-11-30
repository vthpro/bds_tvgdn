CREATE TABLE `posts` (
 `id` text PRIMARY KEY NOT NULL,
 `slug` text NOT NULL,
 `data` text NOT NULL,
 `status` text NOT NULL,
 `views` integer DEFAULT 0 NOT NULL,
 `created` text NOT NULL,
 `updated` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `posts_slug_unique` ON `posts` (`slug`);
--> statement-breakpoint
CREATE TABLE `settings` (`id` text PRIMARY KEY NOT NULL, `data` text NOT NULL);
--> statement-breakpoint
CREATE TABLE `events` (
 `id` text PRIMARY KEY NOT NULL,
 `day` text NOT NULL,
 `kind` text NOT NULL,
 `post_id` text DEFAULT '' NOT NULL,
 `visitor` text NOT NULL,
 `created` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `uploads` (`key` text PRIMARY KEY NOT NULL, `created` text NOT NULL);
