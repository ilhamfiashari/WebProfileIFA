-- AlterTable
ALTER TABLE "ScheduleActivity" ADD COLUMN "quota" INTEGER;

-- AlterTable
ALTER TABLE "ScheduleException" ADD COLUMN "quota" INTEGER;

-- CreateTable
CREATE TABLE "ScheduleBooking" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scheduleActivityId" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "thesisStudentId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ScheduleBooking_scheduleActivityId_fkey" FOREIGN KEY ("scheduleActivityId") REFERENCES "ScheduleActivity" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ScheduleBooking_thesisStudentId_fkey" FOREIGN KEY ("thesisStudentId") REFERENCES "ThesisStudent" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "ScheduleBooking_scheduleActivityId_date_thesisStudentId_key" ON "ScheduleBooking"("scheduleActivityId", "date", "thesisStudentId");
