import {sqliteTable,text,integer,index,uniqueIndex,check} from 'drizzle-orm/sqlite-core';
import {sql} from 'drizzle-orm';
export const profiles=sqliteTable('profiles',{id:text('id').primaryKey(),email:text('email').notNull(),name:text('name').notNull(),phone:text('phone').notNull().default(''),profileCompleted:integer('profile_completed').notNull().default(0),role:text('role').notNull().default('student'),teacherId:text('teacher_id'),country:text('country').notNull().default(''),native:text('native').notNull().default(''),city:text('city').notNull().default(''),code:text('code').notNull(),createdAt:text('created_at').notNull()},t=>[uniqueIndex('profiles_code').on(t.code),uniqueIndex('one_account_per_teacher').on(t.teacherId).where(sql`${t.role} = 'teacher'`)]);
export const slots=sqliteTable('slots',{id:text('id').primaryKey(),teacherId:text('teacher_id').notNull(),date:text('date').notNull(),time:text('time').notNull(),duration:integer('duration').notNull(),startsAt:text('starts_at').notNull(),endsAt:text('ends_at').notNull()},t=>[uniqueIndex('slots_teacher_start').on(t.teacherId,t.startsAt).where(sql`${t.id} NOT LIKE 'availability:%'`)]);
export const bookings=sqliteTable('bookings',{id:text('id').primaryKey(),userId:text('user_id').notNull().references(()=>profiles.id),teacherId:text('teacher_id').notNull(),language:text('language').notNull(),type:text('type').notNull(),slotId:text('slot_id').notNull().references(()=>slots.id),status:text('status').notNull().default('requested'),topic:text('topic').notNull().default(''),bookId:text('book_id').notNull().default(''),note:text('note').notNull().default(''),meeting:text('meeting').notNull().default(''),duration:integer('duration').notNull(),changeSlot:text('change_slot'),changeNote:text('change_note'),createdAt:text('created_at').notNull()},t=>[uniqueIndex('one_active_booking_per_slot').on(t.slotId).where(sql`${t.status} IN ('requested','confirmed')`),index('bookings_user').on(t.userId),index('bookings_teacher').on(t.teacherId)]);
export const notifications=sqliteTable('notifications',{id:text('id').primaryKey(),userId:text('user_id').notNull(),title:text('title').notNull(),text:text('text').notNull(),path:text('path').notNull().default('my'),read:integer('read').notNull().default(0),createdAt:text('created_at').notNull()},t=>[index('notifications_user').on(t.userId)]);
export const materials=sqliteTable('materials',{id:text('id').primaryKey(),bookingId:text('booking_id'),authorId:text('author_id').notNull(),text:text('text').notNull(),published:integer('published').notNull().default(0),updatedAt:text('updated_at').notNull()});
export const settings=sqliteTable('settings',{key:text('key').primaryKey(),value:text('value').notNull()});
export const seededDates=sqliteTable('seeded_dates',{date:text('date').primaryKey()});
export const referrals=sqliteTable('referrals',{id:text('id').primaryKey(),userId:text('user_id').notNull(),referrerId:text('referrer_id').notNull(),code:text('code').notNull(),status:text('status').notNull().default('policy_pending')},t=>[uniqueIndex('one_referral_per_user').on(t.userId)]);
export const benefits=sqliteTable('benefits',{id:text('id').primaryKey(),userId:text('user_id').notNull(),referralId:text('referral_id').notNull(),usedBy:text('used_by')},t=>[uniqueIndex('benefit_grant_once').on(t.userId,t.referralId),uniqueIndex('benefit_booking_once').on(t.usedBy)]);
export const weeklySlots=sqliteTable('weekly_slots',{id:text('id').primaryKey(),teacherId:text('teacher_id').notNull(),weekday:integer('weekday').notNull(),time:text('time').notNull()},t=>[uniqueIndex('weekly_teacher_time').on(t.teacherId,t.weekday,t.time)]);
export const scheduleExceptions=sqliteTable('schedule_exceptions',{id:text('id').primaryKey(),teacherId:text('teacher_id').notNull(),date:text('date').notNull()},t=>[uniqueIndex('exception_teacher_date').on(t.teacherId,t.date)]);
export const conversations=sqliteTable('conversations',{id:text('id').primaryKey(),learnerId:text('learner_id').notNull().references(()=>profiles.id),teacherAccount:text('teacher_account').notNull().references(()=>profiles.id),teacherId:text('teacher_id').notNull(),updatedAt:text('updated_at').notNull()},t=>[uniqueIndex('conversation_pair').on(t.learnerId,t.teacherAccount,t.teacherId)]);
export const messages=sqliteTable('messages',{id:text('id').primaryKey(),conversationId:text('conversation_id').notNull().references(()=>conversations.id),senderId:text('sender_id').notNull().references(()=>profiles.id),body:text('body').notNull(),createdAt:text('created_at').notNull(),seen:integer('seen').notNull().default(0)},t=>[index('messages_conversation_time').on(t.conversationId,t.createdAt)]);
export const matchingRequests=sqliteTable('matching_requests',{id:text('id').primaryKey(),learnerId:text('learner_id').notNull().references(()=>profiles.id),teacherId:text('teacher_id'),proposedTeacher:text('proposed_teacher'),language:text('language').notNull(),lesson:text('lesson').notNull(),times:text('times').notNull(),purpose:text('purpose').notNull(),level:text('level').notNull(),allowAlternative:integer('allow_alternative').notNull().default(0),status:text('status').notNull().default('requested'),createdAt:text('created_at').notNull()},t=>[index('matching_learner').on(t.learnerId),index('matching_teacher').on(t.teacherId)]);
export const learningPreferences=sqliteTable('learning_preferences',{
 userId:text('user_id').primaryKey().notNull().references(()=>profiles.id,{onDelete:'cascade'}),
 language:text('language').notNull(),
 level:text('level').notNull(),
 interests:text('interests').notNull(),
 goal:text('goal').notNull(),
});
export const lessonReviews=sqliteTable('lesson_reviews',{
 bookingId:text('booking_id').primaryKey().notNull().references(()=>bookings.id,{onDelete:'cascade'}),
 rating:integer('rating').notNull(),
 comment:text('comment').notNull().default(''),
 recommended:integer('recommended'),
 createdAt:text('created_at').notNull(),
},t=>[
 check('lesson_review_rating',sql`${t.rating} BETWEEN 1 AND 5`),
 check('lesson_review_recommendation',sql`${t.recommended} IN (0, 1)`),
]);

export const coordinationMessages=sqliteTable('coordination_messages',{
 id:text('id').primaryKey(),requestId:text('request_id').notNull().references(()=>matchingRequests.id,{onDelete:'cascade'}),senderId:text('sender_id').notNull().references(()=>profiles.id),body:text('body').notNull(),createdAt:text('created_at').notNull(),
},t=>[index('coordination_request_time').on(t.requestId,t.createdAt)]);

export const availabilityBlocks=sqliteTable('availability_blocks',{id:text('id').primaryKey(),teacherId:text('teacher_id').notNull(),date:text('date').notNull(),time:text('time').notNull(),startsAt:text('starts_at').notNull(),endsAt:text('ends_at').notNull()},t=>[uniqueIndex('availability_teacher_start').on(t.teacherId,t.startsAt)]);
