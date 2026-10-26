-- AlterTable
ALTER TABLE "ScheduleBooking" ADD COLUMN "cancelledAt" DATETIME;
ALTER TABLE "ScheduleBooking" ADD COLUMN "cancelledReason" TEXT;

-- AlterTable
ALTER TABLE "ThesisProgress" ADD COLUMN "cancelledAt" DATETIME;
