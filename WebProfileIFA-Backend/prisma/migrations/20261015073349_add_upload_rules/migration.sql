/*
  Warnings:

  - You are about to drop the `RoleUploadPolicy` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "RoleUploadPolicy";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "UploadRule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "endpointKey" TEXT NOT NULL,
    "allowedExtensionsCsv" TEXT NOT NULL,
    "maxSizeKb" INTEGER NOT NULL,
    "maxFiles" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "UploadRuleRole" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ruleId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    CONSTRAINT "UploadRuleRole_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "UploadRule" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "UploadRuleRole_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "UploadRule_endpointKey_key" ON "UploadRule"("endpointKey");

-- CreateIndex
CREATE UNIQUE INDEX "UploadRuleRole_ruleId_roleId_key" ON "UploadRuleRole"("ruleId", "roleId");

-- Seed one row per real upload endpoint (src/roles/upload-endpoints.ts),
-- using that endpoint's own current hardcoded allowed types/size as the
-- starting policy — so every endpoint is immediately reviewable instead of
-- the list looking unconfigured on first load. Fixed ids so this migration
-- is idempotent to read even though it isn't re-run.
INSERT INTO "UploadRule" ("id", "endpointKey", "allowedExtensionsCsv", "maxSizeKb", "maxFiles", "isActive", "updatedAt") VALUES
  ('upload_rule_uploads_image', 'uploads-image', 'png,jpg,jpeg', 1024, 1, true, CURRENT_TIMESTAMP),
  ('upload_rule_course_materials_file', 'course-materials-file', 'pdf', 1024, 1, true, CURRENT_TIMESTAMP),
  ('upload_rule_thesis_progress_file', 'thesis-progress-file', 'pdf,docx', 1024, 1, true, CURRENT_TIMESTAMP),
  ('upload_rule_thesis_signature', 'thesis-signature', 'png,jpg,jpeg', 1024, 1, true, CURRENT_TIMESTAMP),
  ('upload_rule_thesis_import', 'thesis-import', 'xlsx', 2048, 1, true, CURRENT_TIMESTAMP),
  ('upload_rule_perwalian_chatbot_document', 'perwalian-chatbot-document', 'pdf,pptx', 5120, 1, true, CURRENT_TIMESTAMP),
  ('upload_rule_perwalian_issue_attachment', 'perwalian-issue-attachment', 'png,jpg,jpeg,pdf', 1024, 1, true, CURRENT_TIMESTAMP),
  ('upload_rule_quality_chatbot_document', 'quality-chatbot-document', 'pdf,docx,xlsx,md', 5120, 1, true, CURRENT_TIMESTAMP),
  ('upload_rule_feedback_report_screenshot', 'feedback-report-screenshot', 'png,jpg,jpeg', 500, 1, true, CURRENT_TIMESTAMP),
  ('upload_rule_plagiarism_bap_document', 'plagiarism-bap-document', 'pdf', 1024, 1, true, CURRENT_TIMESTAMP),
  ('upload_rule_schedule_import_seminar', 'schedule-import-seminar', 'xlsx', 2048, 1, true, CURRENT_TIMESTAMP);
