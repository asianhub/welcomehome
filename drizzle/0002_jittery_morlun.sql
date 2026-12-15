CREATE TABLE `conversations` (
	`id` text PRIMARY KEY NOT NULL,
	`learner_id` text NOT NULL,
	`teacher_account` text NOT NULL,
	`teacher_id` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`learner_id`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`teacher_account`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `conversation_pair` ON `conversations` (`learner_id`,`teacher_account`,`teacher_id`);--> statement-breakpoint
CREATE TABLE `matching_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`learner_id` text NOT NULL,
	`teacher_id` text,
	`proposed_teacher` text,
	`language` text NOT NULL,
	`lesson` text NOT NULL,
	`times` text NOT NULL,
	`purpose` text NOT NULL,
	`level` text NOT NULL,
	`allow_alternative` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'requested' NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`learner_id`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `matching_learner` ON `matching_requests` (`learner_id`);--> statement-breakpoint
CREATE INDEX `matching_teacher` ON `matching_requests` (`teacher_id`);--> statement-breakpoint
CREATE TABLE `messages` (
	`id` text PRIMARY KEY NOT NULL,
	`conversation_id` text NOT NULL,
	`sender_id` text NOT NULL,
	`body` text NOT NULL,
	`created_at` text NOT NULL,
	`seen` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`sender_id`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `messages_conversation_time` ON `messages` (`conversation_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `schedule_exceptions` (
	`id` text PRIMARY KEY NOT NULL,
	`teacher_id` text NOT NULL,
	`date` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `exception_teacher_date` ON `schedule_exceptions` (`teacher_id`,`date`);--> statement-breakpoint
CREATE TABLE `weekly_slots` (
	`id` text PRIMARY KEY NOT NULL,
	`teacher_id` text NOT NULL,
	`weekday` integer NOT NULL,
	`time` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `weekly_teacher_time` ON `weekly_slots` (`teacher_id`,`weekday`,`time`);
--> statement-breakpoint
CREATE TRIGGER booking_no_overlap_insert BEFORE INSERT ON bookings
WHEN NEW.status IN ('requested','confirmed') AND EXISTS (
 SELECT 1 FROM bookings b JOIN slots old ON old.id=b.slot_id JOIN slots next ON next.id=NEW.slot_id
 WHERE b.status IN ('requested','confirmed') AND (b.user_id=NEW.user_id OR b.teacher_id=NEW.teacher_id)
 AND old.starts_at<next.ends_at AND old.ends_at>next.starts_at
)
BEGIN SELECT RAISE(ABORT,'overlapping_booking'); END;
--> statement-breakpoint
CREATE TRIGGER booking_no_overlap_update BEFORE UPDATE OF slot_id,status ON bookings
WHEN NEW.status IN ('requested','confirmed') AND EXISTS (
 SELECT 1 FROM bookings b JOIN slots old ON old.id=b.slot_id JOIN slots next ON next.id=NEW.slot_id
 WHERE b.id<>NEW.id AND b.status IN ('requested','confirmed') AND (b.user_id=NEW.user_id OR b.teacher_id=NEW.teacher_id)
 AND old.starts_at<next.ends_at AND old.ends_at>next.starts_at
)
BEGIN SELECT RAISE(ABORT,'overlapping_booking'); END;
--> statement-breakpoint
CREATE TRIGGER booking_available_insert BEFORE INSERT ON bookings
WHEN NEW.status IN ('requested','confirmed') AND EXISTS (
 SELECT 1 FROM slots s WHERE s.id=NEW.slot_id AND (
 EXISTS(SELECT 1 FROM schedule_exceptions e WHERE e.teacher_id=s.teacher_id AND e.date=s.date)
 OR (s.id LIKE 'weekly:%' AND NOT EXISTS(SELECT 1 FROM weekly_slots w WHERE w.teacher_id=s.teacher_id AND w.weekday=CAST(strftime('%w',s.date) AS INTEGER) AND w.time=s.time)))
)
BEGIN SELECT RAISE(ABORT,'overlapping_slot'); END;
--> statement-breakpoint
CREATE TRIGGER booking_available_update BEFORE UPDATE OF slot_id ON bookings
WHEN NEW.slot_id<>OLD.slot_id AND EXISTS (
 SELECT 1 FROM slots s WHERE s.id=NEW.slot_id AND (
 EXISTS(SELECT 1 FROM schedule_exceptions e WHERE e.teacher_id=s.teacher_id AND e.date=s.date)
 OR (s.id LIKE 'weekly:%' AND NOT EXISTS(SELECT 1 FROM weekly_slots w WHERE w.teacher_id=s.teacher_id AND w.weekday=CAST(strftime('%w',s.date) AS INTEGER) AND w.time=s.time)))
)
BEGIN SELECT RAISE(ABORT,'overlapping_slot'); END;
--> statement-breakpoint
DROP TRIGGER slots_no_overlap;
--> statement-breakpoint
CREATE TRIGGER slots_no_overlap BEFORE INSERT ON slots
WHEN NOT EXISTS(SELECT 1 FROM slots WHERE id=NEW.id)
AND EXISTS(SELECT 1 FROM slots s WHERE s.teacher_id=NEW.teacher_id AND s.starts_at<NEW.ends_at AND s.ends_at>NEW.starts_at AND (
 s.id NOT LIKE 'weekly:%'
 OR EXISTS(SELECT 1 FROM bookings b WHERE b.slot_id=s.id AND b.status IN ('requested','confirmed'))
 OR EXISTS(SELECT 1 FROM weekly_slots w WHERE w.teacher_id=s.teacher_id AND w.weekday=CAST(strftime('%w',s.date) AS INTEGER) AND w.time=s.time)))
BEGIN SELECT RAISE(ABORT,'overlapping_slot'); END;
