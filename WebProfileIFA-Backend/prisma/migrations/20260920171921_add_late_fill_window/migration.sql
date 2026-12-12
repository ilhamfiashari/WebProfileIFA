-- AlterTable
-- Plain ADD COLUMN (not Prisma's table rebuild) so the live ScheduleBooking /
-- ThesisProgress tables and their cascading children are never recreated.
ALTER TABLE "ScheduleBooking" ADD COLUMN "lateFillGrantedAt" DATETIME;
ALTER TABLE "ScheduleBooking" ADD COLUMN "lateFillNote" TEXT;
ALTER TABLE "ScheduleBooking" ADD COLUMN "lateFillUntil" DATETIME;
ALTER TABLE "ThesisProgress" ADD COLUMN "lateFillUntil" DATETIME;
