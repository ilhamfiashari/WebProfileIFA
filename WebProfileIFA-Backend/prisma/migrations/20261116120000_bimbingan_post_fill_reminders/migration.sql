-- AlterTable
ALTER TABLE "ScheduleActivity" ADD COLUMN "sessionReminderHours" TEXT;

-- AlterTable
ALTER TABLE "ScheduleException" ADD COLUMN "sessionReminderHours" TEXT;

-- AlterTable
ALTER TABLE "ScheduleBooking" ADD COLUMN "sessionReminderHours" TEXT;
ALTER TABLE "ScheduleBooking" ADD COLUMN "sessionRemindersSent" TEXT;
