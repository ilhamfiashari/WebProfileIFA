-- DropIndex
DROP INDEX "PlagiarismCheckRequest_thesisStudentId_key";

-- CreateIndex
CREATE INDEX "PlagiarismCheckRequest_thesisStudentId_idx" ON "PlagiarismCheckRequest"("thesisStudentId");

