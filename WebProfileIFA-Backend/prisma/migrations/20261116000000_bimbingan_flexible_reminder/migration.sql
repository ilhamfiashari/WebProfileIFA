-- AlterTable
ALTER TABLE "ScheduleActivity" ADD COLUMN "fillDeadlineHours" INTEGER NOT NULL DEFAULT 24;
ALTER TABLE "ScheduleActivity" ADD COLUMN "fillReminderHours" INTEGER;

-- AlterTable
ALTER TABLE "ScheduleException" ADD COLUMN "fillDeadlineHours" INTEGER;
ALTER TABLE "ScheduleException" ADD COLUMN "fillReminderHours" INTEGER;

-- AlterTable
ALTER TABLE "ScheduleBooking" ADD COLUMN "fillReminderHours" INTEGER;
