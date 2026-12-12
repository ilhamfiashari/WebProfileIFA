-- Adds database-level CHECK constraints to the string columns that stand
-- in for enums on the upload-related tables. These values are already
-- validated by class-validator DTOs (@IsIn) before a request reaches the
-- service layer, but nothing below the application enforced them — a
-- direct write (manual migration, script, future endpoint) could still
-- leave one of these rows holding a value the rest of the code never
-- expects. This is the last-line-of-defense layer, not a replacement for
-- the existing DTO validation.
--
-- SQLite has no ALTER TABLE ... ADD CONSTRAINT, so each table is rebuilt
-- (the same "RedefineTables" pattern Prisma itself generates for SQLite
-- column changes) with the CHECK clauses added, existing rows copied
-- across unchanged, then swapped in under the original name.

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;

-- PerwalianDocument.sourceType / status
CREATE TABLE "new_PerwalianDocument" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "originalName" TEXT,
    "sourceType" TEXT NOT NULL DEFAULT 'pdf' CHECK ("sourceType" IN ('pdf', 'pptx', 'google_docs', 'google_sheets', 'google_slides')),
    "sourceUrl" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "pageCount" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'Processing' CHECK ("status" IN ('Processing', 'Ready', 'Failed')),
    "errorMessage" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_PerwalianDocument" ("createdAt", "errorMessage", "id", "order", "originalName", "pageCount", "published", "sourceType", "sourceUrl", "status", "title", "updatedAt") SELECT "createdAt", "errorMessage", "id", "order", "originalName", "pageCount", "published", "sourceType", "sourceUrl", "status", "title", "updatedAt" FROM "PerwalianDocument";
DROP TABLE "PerwalianDocument";
ALTER TABLE "new_PerwalianDocument" RENAME TO "PerwalianDocument";
CREATE INDEX "PerwalianDocument_order_idx" ON "PerwalianDocument"("order");

-- QualityDocument.sourceType / status
CREATE TABLE "new_QualityDocument" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "originalName" TEXT,
    "sourceType" TEXT NOT NULL DEFAULT 'pdf' CHECK ("sourceType" IN ('pdf', 'docx', 'xlsx', 'md', 'google_docs', 'google_sheets', 'google_slides')),
    "sourceUrl" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "pageCount" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'Processing' CHECK ("status" IN ('Processing', 'Ready', 'Failed')),
    "errorMessage" TEXT,
    "chunkCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_QualityDocument" ("chunkCount", "createdAt", "errorMessage", "id", "order", "originalName", "pageCount", "published", "sourceType", "sourceUrl", "status", "title", "updatedAt") SELECT "chunkCount", "createdAt", "errorMessage", "id", "order", "originalName", "pageCount", "published", "sourceType", "sourceUrl", "status", "title", "updatedAt" FROM "QualityDocument";
DROP TABLE "QualityDocument";
ALTER TABLE "new_QualityDocument" RENAME TO "QualityDocument";
CREATE INDEX "QualityDocument_order_idx" ON "QualityDocument"("order");

-- ThesisDocument.category / status
CREATE TABLE "new_ThesisDocument" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "thesisStudentId" TEXT NOT NULL,
    "thesisProgressId" TEXT,
    "category" TEXT NOT NULL CHECK ("category" IN ('Bab I - Pendahuluan', 'Bab II - Tinjauan Pustaka', 'Bab III - Metodologi', 'Bab IV - Hasil dan Pembahasan', 'Bab V - Penutup')),
    "title" TEXT,
    "driveLink" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Menunggu' CHECK ("status" IN ('Menunggu', 'Disetujui', 'Perlu Revisi')),
    "dosenNotes" TEXT,
    "reviewedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ThesisDocument_thesisStudentId_fkey" FOREIGN KEY ("thesisStudentId") REFERENCES "ThesisStudent" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ThesisDocument_thesisProgressId_fkey" FOREIGN KEY ("thesisProgressId") REFERENCES "ThesisProgress" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_ThesisDocument" ("category", "createdAt", "dosenNotes", "driveLink", "id", "reviewedAt", "status", "thesisProgressId", "thesisStudentId", "title") SELECT "category", "createdAt", "dosenNotes", "driveLink", "id", "reviewedAt", "status", "thesisProgressId", "thesisStudentId", "title" FROM "ThesisDocument";
DROP TABLE "ThesisDocument";
ALTER TABLE "new_ThesisDocument" RENAME TO "ThesisDocument";

-- FeedbackReport.type / status
CREATE TABLE "new_FeedbackReport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentEmail" TEXT NOT NULL,
    "studentName" TEXT,
    "type" TEXT NOT NULL CHECK ("type" IN ('Saran Fitur', 'Bug')),
    "message" TEXT NOT NULL,
    "screenshotName" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Baru' CHECK ("status" IN ('Baru', 'Ditinjau', 'Selesai')),
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" DATETIME
);
INSERT INTO "new_FeedbackReport" ("createdAt", "id", "message", "reviewedAt", "screenshotName", "status", "studentEmail", "studentName", "type") SELECT "createdAt", "id", "message", "reviewedAt", "screenshotName", "status", "studentEmail", "studentName", "type" FROM "FeedbackReport";
DROP TABLE "FeedbackReport";
ALTER TABLE "new_FeedbackReport" RENAME TO "FeedbackReport";

PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
