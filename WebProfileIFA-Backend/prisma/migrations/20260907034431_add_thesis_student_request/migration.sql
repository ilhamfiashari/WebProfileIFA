-- CreateTable
CREATE TABLE "ThesisStudentRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nim" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "thesisTitle" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "rejectionReason" TEXT,
    "reviewedAt" DATETIME,
    "resultingStudentId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "ThesisStudentRequest_status_idx" ON "ThesisStudentRequest"("status");

-- CreateIndex
CREATE INDEX "ThesisStudentRequest_nim_idx" ON "ThesisStudentRequest"("nim");

-- CreateIndex
CREATE INDEX "ThesisStudentRequest_email_idx" ON "ThesisStudentRequest"("email");
