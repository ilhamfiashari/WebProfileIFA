-- AlterTable
ALTER TABLE "ThesisKanbanCard" ADD COLUMN "assignees" TEXT NOT NULL DEFAULT '[]';

-- CreateTable
CREATE TABLE "ThesisKanbanTeamMember" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "boardOwnerId" TEXT NOT NULL,
    "memberStudentId" TEXT,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nim" TEXT,
    "role" TEXT NOT NULL DEFAULT 'member',
    "invitedByName" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ThesisKanbanTeamMember_boardOwnerId_fkey" FOREIGN KEY ("boardOwnerId") REFERENCES "ThesisStudent" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ThesisKanbanTeamMember_memberStudentId_fkey" FOREIGN KEY ("memberStudentId") REFERENCES "ThesisStudent" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ThesisKanbanAttachment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cardId" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "category" TEXT,
    "addedByRole" TEXT NOT NULL DEFAULT 'student',
    "addedByName" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ThesisKanbanAttachment_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "ThesisKanbanCard" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "ThesisKanbanTeamMember_boardOwnerId_email_key" ON "ThesisKanbanTeamMember"("boardOwnerId", "email");

-- CreateIndex
CREATE INDEX "ThesisKanbanTeamMember_boardOwnerId_idx" ON "ThesisKanbanTeamMember"("boardOwnerId");

-- CreateIndex
CREATE INDEX "ThesisKanbanTeamMember_memberStudentId_idx" ON "ThesisKanbanTeamMember"("memberStudentId");

-- CreateIndex
CREATE INDEX "ThesisKanbanTeamMember_email_idx" ON "ThesisKanbanTeamMember"("email");

-- CreateIndex
CREATE INDEX "ThesisKanbanAttachment_cardId_createdAt_idx" ON "ThesisKanbanAttachment"("cardId", "createdAt");
