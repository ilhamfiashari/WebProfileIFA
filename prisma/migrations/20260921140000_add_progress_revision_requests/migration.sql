-- CreateTable
CREATE TABLE "ProgressRevisionRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "thesisProgressId" TEXT NOT NULL,
    "thesisStudentId" TEXT NOT NULL,
    "proposedNotes" TEXT,
    "proposedDriveLink" TEXT,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Menunggu',
    "dosenNotes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" DATETIME,
    CONSTRAINT "ProgressRevisionRequest_thesisProgressId_fkey" FOREIGN KEY ("thesisProgressId") REFERENCES "ThesisProgress" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProgressRevisionRequest_thesisStudentId_fkey" FOREIGN KEY ("thesisStudentId") REFERENCES "ThesisStudent" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "ProgressRevisionRequest_thesisProgressId_status_idx" ON "ProgressRevisionRequest"("thesisProgressId", "status");

-- CreateIndex
CREATE INDEX "ProgressRevisionRequest_thesisStudentId_idx" ON "ProgressRevisionRequest"("thesisStudentId");

-- CreateIndex
CREATE INDEX "ProgressRevisionRequest_status_idx" ON "ProgressRevisionRequest"("status");
