-- CreateTable
CREATE TABLE "FeedbackReport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentEmail" TEXT NOT NULL,
    "studentName" TEXT,
    "type" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "screenshotName" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Baru',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
