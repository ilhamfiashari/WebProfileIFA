-- CreateTable: ThesisKanbanCard
CREATE TABLE "ThesisKanbanCard" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "thesisStudentId" TEXT NOT NULL,
    "column" TEXT NOT NULL DEFAULT 'backlog',
    "position" INTEGER NOT NULL DEFAULT 0,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "priority" TEXT NOT NULL DEFAULT 'medium',
    "category" TEXT NOT NULL DEFAULT 'Umum',
    "labels" TEXT NOT NULL DEFAULT '[]',
    "dueDate" DATETIME,
    "referenceLink" TEXT,
    "createdByRole" TEXT NOT NULL DEFAULT 'student',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ThesisKanbanCard_thesisStudentId_fkey" FOREIGN KEY ("thesisStudentId") REFERENCES "ThesisStudent" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: ThesisKanbanChecklistItem
CREATE TABLE "ThesisKanbanChecklistItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cardId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ThesisKanbanChecklistItem_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "ThesisKanbanCard" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: ThesisKanbanComment
CREATE TABLE "ThesisKanbanComment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cardId" TEXT NOT NULL,
    "authorRole" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ThesisKanbanComment_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "ThesisKanbanCard" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: ThesisKanbanActivity
CREATE TABLE "ThesisKanbanActivity" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "thesisStudentId" TEXT NOT NULL,
    "cardId" TEXT,
    "actorRole" TEXT NOT NULL,
    "actorName" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "cardTitle" TEXT NOT NULL,
    "fromColumn" TEXT,
    "toColumn" TEXT,
    "detail" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ThesisKanbanActivity_thesisStudentId_fkey" FOREIGN KEY ("thesisStudentId") REFERENCES "ThesisStudent" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ThesisKanbanActivity_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "ThesisKanbanCard" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "ThesisKanbanCard_thesisStudentId_column_position_idx" ON "ThesisKanbanCard"("thesisStudentId", "column", "position");
CREATE INDEX "ThesisKanbanCard_thesisStudentId_updatedAt_idx" ON "ThesisKanbanCard"("thesisStudentId", "updatedAt");
CREATE INDEX "ThesisKanbanChecklistItem_cardId_position_idx" ON "ThesisKanbanChecklistItem"("cardId", "position");
CREATE INDEX "ThesisKanbanComment_cardId_createdAt_idx" ON "ThesisKanbanComment"("cardId", "createdAt");
CREATE INDEX "ThesisKanbanActivity_thesisStudentId_createdAt_idx" ON "ThesisKanbanActivity"("thesisStudentId", "createdAt");
CREATE INDEX "ThesisKanbanActivity_createdAt_idx" ON "ThesisKanbanActivity"("createdAt");
