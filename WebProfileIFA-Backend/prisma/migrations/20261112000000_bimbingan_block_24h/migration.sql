-- AlterTable
ALTER TABLE "ThesisStudent" ADD COLUMN "bimbinganBlockedAt" DATETIME;
ALTER TABLE "ThesisStudent" ADD COLUMN "bimbinganBlockedUntil" DATETIME;
ALTER TABLE "ThesisStudent" ADD COLUMN "bimbinganBlockPermanent" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ThesisStudent" ADD COLUMN "bimbinganStreakResetAt" DATETIME;
ALTER TABLE "ThesisStudent" ADD COLUMN "bimbinganUnblockedAt" DATETIME;

-- AlterTable
ALTER TABLE "ScheduleBooking" ADD COLUMN "fillDeadlineHours" INTEGER NOT NULL DEFAULT 24;
ALTER TABLE "ScheduleBooking" ADD COLUMN "fillReminder48SentAt" DATETIME;
ALTER TABLE "ScheduleBooking" ADD COLUMN "fillReminder27SentAt" DATETIME;
ALTER TABLE "ScheduleBooking" ADD COLUMN "autoCancelledAt" DATETIME;

-- Bookings that exist right now were made under the old rule (riwayat due 1 hour
-- before the session). Keep that deadline for them, so deploying the 24-hour rule
-- does not void sessions students booked yesterday. Only bookings made from now on
-- get the column's default of 24, and misses made before this migration never count
-- toward a block (autoCancelledAt stays empty for them).
UPDATE "ScheduleBooking" SET "fillDeadlineHours" = 1;
