-- AlterTable
ALTER TABLE "ThesisStudent" ADD COLUMN "scheme" TEXT DEFAULT 'Reguler';

-- CreateTable
CREATE TABLE "ThesisProgress" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "thesisStudentId" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "notes" TEXT,
    "driveLink" TEXT,
    "fileName" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ThesisProgress_thesisStudentId_fkey" FOREIGN KEY ("thesisStudentId") REFERENCES "ThesisStudent" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
