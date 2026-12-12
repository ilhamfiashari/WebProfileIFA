-- AlterTable
ALTER TABLE "ScheduleActivity" ADD COLUMN "isManual" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ScheduleActivity" ADD COLUMN "manualNote" TEXT;
