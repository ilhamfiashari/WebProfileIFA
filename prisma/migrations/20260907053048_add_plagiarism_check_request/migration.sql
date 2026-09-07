-- CreateTable
CREATE TABLE "PlagiarismCheckRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "thesisStudentId" TEXT NOT NULL,
    "driveFolderLink" TEXT NOT NULL,
    "examDate" DATETIME NOT NULL,
    "bapDocumentName" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Menunggu',
    "dosenNotes" TEXT,
    "reviewedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PlagiarismCheckRequest_thesisStudentId_fkey" FOREIGN KEY ("thesisStudentId") REFERENCES "ThesisStudent" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "PlagiarismCheckRequest_thesisStudentId_key" ON "PlagiarismCheckRequest"("thesisStudentId");
