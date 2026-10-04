-- CreateTable
CREATE TABLE "ThesisApprovalLetter" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "thesisStudentId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "note" TEXT,
    "issuedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "snapshot" TEXT NOT NULL,
    "snapshotHash" TEXT NOT NULL,
    "verificationCodeHash" TEXT NOT NULL,
    "verificationCodeCipher" TEXT NOT NULL,
    CONSTRAINT "ThesisApprovalLetter_thesisStudentId_fkey" FOREIGN KEY ("thesisStudentId") REFERENCES "ThesisStudent" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "ThesisApprovalLetter_verificationCodeHash_key" ON "ThesisApprovalLetter"("verificationCodeHash");

-- CreateIndex
CREATE INDEX "ThesisApprovalLetter_thesisStudentId_type_idx" ON "ThesisApprovalLetter"("thesisStudentId", "type");
