-- AlterTable
ALTER TABLE "ThesisDocument" ADD COLUMN "thesisProgressId" TEXT REFERENCES "ThesisProgress" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
