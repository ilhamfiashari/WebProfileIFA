-- CreateTable
CREATE TABLE "PerwalianIssue" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentEmail" TEXT NOT NULL,
    "nim" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'medium',
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "attachmentName" TEXT,
    "attachmentExt" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Baru',
    "adminNote" TEXT,
    "reviewedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "PerwalianIssue_studentEmail_createdAt_idx" ON "PerwalianIssue"("studentEmail", "createdAt");

-- CreateIndex
CREATE INDEX "PerwalianIssue_status_idx" ON "PerwalianIssue"("status");
