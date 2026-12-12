-- AlterTable
ALTER TABLE "ScheduleActivity" ADD COLUMN "asyncQuota" INTEGER;

-- AlterTable
ALTER TABLE "ScheduleException" ADD COLUMN "asyncQuota" INTEGER;

-- AlterTable
ALTER TABLE "ScheduleBooking" ADD COLUMN "seatMode" TEXT;
ALTER TABLE "ScheduleBooking" ADD COLUMN "seatModeChangedAt" DATETIME;
