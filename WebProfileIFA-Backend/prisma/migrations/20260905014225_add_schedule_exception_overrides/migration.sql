-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ScheduleException" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scheduleActivityId" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "cancelled" BOOLEAN NOT NULL DEFAULT true,
    "title" TEXT,
    "category" TEXT,
    "startTime" TEXT,
    "endTime" TEXT,
    "className" TEXT,
    "location" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ScheduleException_scheduleActivityId_fkey" FOREIGN KEY ("scheduleActivityId") REFERENCES "ScheduleActivity" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_ScheduleException" ("createdAt", "date", "id", "scheduleActivityId") SELECT "createdAt", "date", "id", "scheduleActivityId" FROM "ScheduleException";
DROP TABLE "ScheduleException";
ALTER TABLE "new_ScheduleException" RENAME TO "ScheduleException";
CREATE UNIQUE INDEX "ScheduleException_scheduleActivityId_date_key" ON "ScheduleException"("scheduleActivityId", "date");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
