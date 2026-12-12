-- AlterTable
ALTER TABLE "ScheduleBooking" ADD COLUMN "filledReminderSentAt" DATETIME;
ALTER TABLE "ScheduleBooking" ADD COLUMN "unfilledReminderSentAt" DATETIME;

-- CreateTable
CREATE TABLE "SiteMenuVisibility" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "visible" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "SiteMenuVisibility_key_key" ON "SiteMenuVisibility"("key");
