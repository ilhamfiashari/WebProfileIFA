-- CreateIndex
CREATE UNIQUE INDEX "ThesisProgress_thesisStudentId_date_key"
ON "ThesisProgress"("thesisStudentId", "date");
