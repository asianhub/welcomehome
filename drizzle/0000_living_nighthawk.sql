CREATE TABLE `benefits` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`referral_id` text NOT NULL,
	`used_by` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `benefit_grant_once` ON `benefits` (`user_id`,`referral_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `benefit_booking_once` ON `benefits` (`used_by`);--> statement-breakpoint
CREATE TABLE `bookings` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`teacher_id` text NOT NULL,
	`language` text NOT NULL,
	`type` text NOT NULL,
	`slot_id` text NOT NULL,
	`status` text DEFAULT 'requested' NOT NULL,
	`topic` text DEFAULT '' NOT NULL,
	`book_id` text DEFAULT '' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`meeting` text DEFAULT '' NOT NULL,
	`duration` integer NOT NULL,
	`change_slot` text,
	`change_note` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`slot_id`) REFERENCES `slots`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `one_active_booking_per_slot` ON `bookings` (`slot_id`) WHERE "bookings"."status" IN ('requested','confirmed');--> statement-breakpoint
CREATE INDEX `bookings_user` ON `bookings` (`user_id`);--> statement-breakpoint
CREATE INDEX `bookings_teacher` ON `bookings` (`teacher_id`);--> statement-breakpoint
CREATE TABLE `materials` (
	`id` text PRIMARY KEY NOT NULL,
	`booking_id` text,
	`author_id` text NOT NULL,
	`text` text NOT NULL,
	`published` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`title` text NOT NULL,
	`text` text NOT NULL,
	`path` text DEFAULT 'my' NOT NULL,
	`read` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `notifications_user` ON `notifications` (`user_id`);--> statement-breakpoint
CREATE TABLE `profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`role` text DEFAULT 'student' NOT NULL,
	`teacher_id` text,
	`country` text DEFAULT '' NOT NULL,
	`native` text DEFAULT '' NOT NULL,
	`city` text DEFAULT '' NOT NULL,
	`code` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `profiles_code` ON `profiles` (`code`);--> statement-breakpoint
CREATE UNIQUE INDEX `one_account_per_teacher` ON `profiles` (`teacher_id`) WHERE "profiles"."role" = 'teacher';--> statement-breakpoint
CREATE TABLE `referrals` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`referrer_id` text NOT NULL,
	`code` text NOT NULL,
	`status` text DEFAULT 'policy_pending' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `one_referral_per_user` ON `referrals` (`user_id`);--> statement-breakpoint
CREATE TABLE `seeded_dates` (
	`date` text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `slots` (
	`id` text PRIMARY KEY NOT NULL,
	`teacher_id` text NOT NULL,
	`date` text NOT NULL,
	`time` text NOT NULL,
	`duration` integer NOT NULL,
	`starts_at` text NOT NULL,
	`ends_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `slots_teacher_start` ON `slots` (`teacher_id`,`starts_at`);
--> statement-breakpoint
CREATE TRIGGER `slots_no_overlap` BEFORE INSERT ON `slots`
WHEN NOT EXISTS(SELECT 1 FROM slots WHERE id=NEW.id)
AND EXISTS(SELECT 1 FROM slots WHERE teacher_id=NEW.teacher_id AND starts_at<NEW.ends_at AND ends_at>NEW.starts_at)
BEGIN SELECT RAISE(ABORT,'overlapping_slot'); END;
