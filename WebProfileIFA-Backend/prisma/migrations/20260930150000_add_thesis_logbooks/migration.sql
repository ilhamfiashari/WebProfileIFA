CREATE TABLE "ThesisLogbook" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "thesisStudentId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Menunggu',
    "submissionNote" TEXT,
    "reviewNote" TEXT,
    "reviewedBy" TEXT,
    "submittedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" DATETIME,
    "approvedAt" DATETIME,
    "snapshot" TEXT NOT NULL,
    "snapshotHash" TEXT NOT NULL,
    "verificationCodeHash" TEXT NOT NULL,
    "verificationCodeCipher" TEXT NOT NULL,
    CONSTRAINT "ThesisLogbook_thesisStudentId_fkey" FOREIGN KEY ("thesisStudentId") REFERENCES "ThesisStudent" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ThesisLogbook_verificationCodeHash_key" ON "ThesisLogbook"("verificationCodeHash");
CREATE INDEX "ThesisLogbook_thesisStudentId_status_idx" ON "ThesisLogbook"("thesisStudentId", "status");
CREATE INDEX "ThesisLogbook_status_submittedAt_idx" ON "ThesisLogbook"("status", "submittedAt");
