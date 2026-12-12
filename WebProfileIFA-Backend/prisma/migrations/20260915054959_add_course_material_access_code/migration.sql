-- CreateTable
CREATE TABLE "CourseMaterialAccessGrant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "materialId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CourseMaterialAccessGrant_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "CourseMaterial" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CourseMaterial" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "courseId" TEXT NOT NULL,
    "meetingNumber" INTEGER NOT NULL,
    "phase" TEXT,
    "title" TEXT NOT NULL,
    "overview" TEXT NOT NULL DEFAULT '',
    "objectives" TEXT NOT NULL DEFAULT '',
    "topics" TEXT NOT NULL DEFAULT '',
    "activity" TEXT NOT NULL DEFAULT '',
    "deliverable" TEXT NOT NULL DEFAULT '',
    "assessment" TEXT NOT NULL DEFAULT '',
    "readingScope" TEXT,
    "references" TEXT NOT NULL DEFAULT '',
    "materialUrl" TEXT,
    "releaseAt" DATETIME,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "accessCode" TEXT,
    "accessCodeEnabled" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "CourseMaterial_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_CourseMaterial" ("activity", "assessment", "courseId", "createdAt", "deliverable", "id", "materialUrl", "meetingNumber", "objectives", "overview", "phase", "published", "readingScope", "references", "releaseAt", "title", "topics", "updatedAt") SELECT "activity", "assessment", "courseId", "createdAt", "deliverable", "id", "materialUrl", "meetingNumber", "objectives", "overview", "phase", "published", "readingScope", "references", "releaseAt", "title", "topics", "updatedAt" FROM "CourseMaterial";
DROP TABLE "CourseMaterial";
ALTER TABLE "new_CourseMaterial" RENAME TO "CourseMaterial";
CREATE INDEX "CourseMaterial_courseId_published_meetingNumber_idx" ON "CourseMaterial"("courseId", "published", "meetingNumber");
CREATE UNIQUE INDEX "CourseMaterial_courseId_meetingNumber_key" ON "CourseMaterial"("courseId", "meetingNumber");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "CourseMaterialAccessGrant_materialId_email_key" ON "CourseMaterialAccessGrant"("materialId", "email");
