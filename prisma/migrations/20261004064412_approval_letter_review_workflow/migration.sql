/*
  Warnings:

  - You are about to drop the column `issuedAt` on the `ThesisApprovalLetter` table. All the data in the column will be lost.
  - You are about to drop the column `note` on the `ThesisApprovalLetter` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ThesisApprovalLetter" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "thesisStudentId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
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
    CONSTRAINT "ThesisApprovalLetter_thesisStudentId_fkey" FOREIGN KEY ("thesisStudentId") REFERENCES "ThesisStudent" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_ThesisApprovalLetter" ("id", "snapshot", "snapshotHash", "thesisStudentId", "type", "verificationCodeCipher", "verificationCodeHash") SELECT "id", "snapshot", "snapshotHash", "thesisStudentId", "type", "verificationCodeCipher", "verificationCodeHash" FROM "ThesisApprovalLetter";
DROP TABLE "ThesisApprovalLetter";
ALTER TABLE "new_ThesisApprovalLetter" RENAME TO "ThesisApprovalLetter";
CREATE UNIQUE INDEX "ThesisApprovalLetter_verificationCodeHash_key" ON "ThesisApprovalLetter"("verificationCodeHash");
CREATE INDEX "ThesisApprovalLetter_thesisStudentId_type_idx" ON "ThesisApprovalLetter"("thesisStudentId", "type");
CREATE INDEX "ThesisApprovalLetter_status_submittedAt_idx" ON "ThesisApprovalLetter"("status", "submittedAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
