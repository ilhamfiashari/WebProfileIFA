-- CreateTable
CREATE TABLE "CourseMaterialFile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "materialId" TEXT NOT NULL,
    "originalName" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CourseMaterialFile_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "CourseMaterial" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "CourseMaterialFile_materialId_order_idx" ON "CourseMaterialFile"("materialId", "order");

-- Backfill: every existing material that already has a file on disk
-- (materialUrl set) gets one CourseMaterialFile row. It reuses the
-- material's own id as the file's id, so the existing physical file at
-- uploads/course-materials/<materialId>.pdf keeps resolving under the new
-- per-file storage scheme without moving anything on disk.
INSERT INTO "CourseMaterialFile" ("id", "materialId", "originalName", "order", "createdAt")
SELECT "id", "id", NULL, 0, "createdAt"
FROM "CourseMaterial"
WHERE "materialUrl" IS NOT NULL;
