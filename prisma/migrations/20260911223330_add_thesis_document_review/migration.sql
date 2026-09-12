-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ThesisDocument" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "thesisStudentId" TEXT NOT NULL,
    "thesisProgressId" TEXT,
    "category" TEXT NOT NULL,
    "title" TEXT,
    "driveLink" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Menunggu',
    "dosenNotes" TEXT,
    "reviewedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ThesisDocument_thesisStudentId_fkey" FOREIGN KEY ("thesisStudentId") REFERENCES "ThesisStudent" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ThesisDocument_thesisProgressId_fkey" FOREIGN KEY ("thesisProgressId") REFERENCES "ThesisProgress" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_ThesisDocument" ("category", "createdAt", "driveLink", "id", "thesisProgressId", "thesisStudentId", "title") SELECT "category", "createdAt", "driveLink", "id", "thesisProgressId", "thesisStudentId", "title" FROM "ThesisDocument";
DROP TABLE "ThesisDocument";
ALTER TABLE "new_ThesisDocument" RENAME TO "ThesisDocument";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

