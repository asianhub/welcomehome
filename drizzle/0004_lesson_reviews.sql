CREATE TABLE `lesson_reviews` (
	`booking_id` text PRIMARY KEY NOT NULL,
	`rating` integer NOT NULL,
	`comment` text DEFAULT '' NOT NULL,
	`recommended` integer,
	`created_at` text NOT NULL,
	FOREIGN KEY (`booking_id`) REFERENCES `bookings`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "lesson_review_rating" CHECK("lesson_reviews"."rating" BETWEEN 1 AND 5),
	CONSTRAINT "lesson_review_recommendation" CHECK("lesson_reviews"."recommended" IN (0, 1))
);
