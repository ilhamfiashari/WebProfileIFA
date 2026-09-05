-- AlterTable
ALTER TABLE "ThesisStudent" ADD COLUMN "proposalSeminarDone" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ThesisStudent" ADD COLUMN "proposalSeminarDate" DATETIME;
ALTER TABLE "ThesisStudent" ADD COLUMN "finalExamDone" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ThesisStudent" ADD COLUMN "finalExamDate" DATETIME;

-- AlterTable
ALTER TABLE "ThesisProgress" ADD COLUMN "dosenNotes" TEXT;
ALTER TABLE "ThesisProgress" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'Menunggu';

-- CreateTable
CREATE TABLE "ThesisDocument" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "thesisStudentId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "title" TEXT,
    "fileName" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ThesisDocument_thesisStudentId_fkey" FOREIGN KEY ("thesisStudentId") REFERENCES "ThesisStudent" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
