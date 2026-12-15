CREATE TABLE `availability_blocks` (
	`id` text PRIMARY KEY NOT NULL,
	`teacher_id` text NOT NULL,
	`date` text NOT NULL,
	`time` text NOT NULL,
	`starts_at` text NOT NULL,
	`ends_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `availability_teacher_start` ON `availability_blocks` (`teacher_id`,`starts_at`);--> statement-breakpoint
DROP INDEX `slots_teacher_start`;--> statement-breakpoint
CREATE UNIQUE INDEX `slots_teacher_start` ON `slots` (`teacher_id`,`starts_at`) WHERE "slots"."id" NOT LIKE 'availability:%';--> statement-breakpoint
DROP TRIGGER slots_no_overlap;
--> statement-breakpoint
CREATE TRIGGER slots_no_overlap BEFORE INSERT ON slots
WHEN NEW.id NOT LIKE 'availability:%' AND NOT EXISTS(SELECT 1 FROM slots WHERE id=NEW.id)
AND EXISTS(SELECT 1 FROM slots s WHERE s.id NOT LIKE 'availability:%' AND s.teacher_id=NEW.teacher_id AND s.starts_at<NEW.ends_at AND s.ends_at>NEW.starts_at AND (
 s.id NOT LIKE 'weekly:%' OR EXISTS(SELECT 1 FROM bookings b WHERE b.slot_id=s.id AND b.status IN ('requested','confirmed'))
 OR EXISTS(SELECT 1 FROM weekly_slots w WHERE w.teacher_id=s.teacher_id AND w.weekday=CAST(strftime('%w',s.date) AS INTEGER) AND w.time=s.time)))
BEGIN SELECT RAISE(ABORT,'overlapping_slot'); END;
--> statement-breakpoint
CREATE TRIGGER booking_blocks_insert BEFORE INSERT ON bookings
WHEN NEW.status IN ('requested','confirmed') AND NEW.slot_id LIKE 'availability:%' AND EXISTS(
 SELECT 1 FROM slots s WHERE s.id=NEW.slot_id AND (SELECT count(*) FROM availability_blocks a WHERE a.teacher_id=s.teacher_id AND a.date=s.date AND a.starts_at>=s.starts_at AND a.starts_at<s.ends_at)<>CASE WHEN s.duration=50 THEN 2 ELSE 1 END)
BEGIN SELECT RAISE(ABORT,'overlapping_slot'); END;
--> statement-breakpoint
CREATE TRIGGER booking_blocks_update BEFORE UPDATE OF slot_id,status ON bookings
WHEN NEW.status IN ('requested','confirmed') AND NEW.slot_id LIKE 'availability:%' AND EXISTS(
 SELECT 1 FROM slots s WHERE s.id=NEW.slot_id AND (SELECT count(*) FROM availability_blocks a WHERE a.teacher_id=s.teacher_id AND a.date=s.date AND a.starts_at>=s.starts_at AND a.starts_at<s.ends_at)<>CASE WHEN s.duration=50 THEN 2 ELSE 1 END)
BEGIN SELECT RAISE(ABORT,'overlapping_slot'); END;
--> statement-breakpoint
CREATE TRIGGER availability_preserve_booked BEFORE DELETE ON availability_blocks
WHEN EXISTS(SELECT 1 FROM bookings b JOIN slots s ON s.id=b.slot_id WHERE b.status IN ('requested','confirmed') AND b.teacher_id=OLD.teacher_id AND s.starts_at<OLD.ends_at AND s.ends_at>OLD.starts_at)
BEGIN SELECT RAISE(ABORT,'overlapping_booking'); END;
