-- RedefineTable (no rows exist yet for ThesisDocument, so a straight
-- recreate is safe: swap the file-based fileName column for a driveLink
-- column, matching the pivot away from file uploads for Dokumen TA).
PRAGMA foreign_keys=OFF;

DROP TABLE "ThesisDocument";

CREATE TABLE "ThesisDocument" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "thesisStudentId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "title" TEXT,
    "driveLink" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ThesisDocument_thesisStudentId_fkey" FOREIGN KEY ("thesisStudentId") REFERENCES "ThesisStudent" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

PRAGMA foreign_keys=ON;
