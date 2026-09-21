-- AlterTable
-- Plain ADD COLUMN (not Prisma's table rebuild) so the live ThesisStudent table
-- and its cascading children are never recreated.
ALTER TABLE "ThesisStudent" ADD COLUMN "locale" TEXT NOT NULL DEFAULT 'id';
ALTER TABLE "ThesisStudentRequest" ADD COLUMN "locale" TEXT NOT NULL DEFAULT 'id';
