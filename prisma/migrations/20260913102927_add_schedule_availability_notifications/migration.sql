-- CreateTable
CREATE TABLE "ScheduleAvailabilityNotification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scheduleActivityId" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "title" TEXT NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "location" TEXT,
    "quota" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ScheduleAvailabilityNotification_scheduleActivityId_fkey" FOREIGN KEY ("scheduleActivityId") REFERENCES "ScheduleActivity" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "ScheduleAvailabilityNotification_date_idx" ON "ScheduleAvailabilityNotification"("date");

-- CreateIndex
CREATE UNIQUE INDEX "ScheduleAvailabilityNotification_scheduleActivityId_date_key" ON "ScheduleAvailabilityNotification"("scheduleActivityId", "date");
