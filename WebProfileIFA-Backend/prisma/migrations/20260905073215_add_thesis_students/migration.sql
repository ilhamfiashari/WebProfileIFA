-- CreateTable
CREATE TABLE "ThesisStudent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nim" TEXT NOT NULL,
    "name" TEXT,
    "thesisTitle" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Berjalan',
    "notes" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "ThesisStudent_nim_key" ON "ThesisStudent"("nim");
