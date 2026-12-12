-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PerwalianDocument" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "originalName" TEXT,
    "sourceType" TEXT NOT NULL DEFAULT 'pdf',
    "sourceUrl" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "pageCount" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'Processing',
    "errorMessage" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_PerwalianDocument" ("createdAt", "errorMessage", "id", "order", "originalName", "pageCount", "published", "status", "title", "updatedAt") SELECT "createdAt", "errorMessage", "id", "order", "originalName", "pageCount", "published", "status", "title", "updatedAt" FROM "PerwalianDocument";
DROP TABLE "PerwalianDocument";
ALTER TABLE "new_PerwalianDocument" RENAME TO "PerwalianDocument";
CREATE INDEX "PerwalianDocument_order_idx" ON "PerwalianDocument"("order");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
