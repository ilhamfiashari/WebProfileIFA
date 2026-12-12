-- CreateTable
CREATE TABLE "PerwalianDocument" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "originalName" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "pageCount" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'Processing',
    "errorMessage" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "PerwalianDocumentChunk" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "documentId" TEXT NOT NULL,
    "chunkIndex" INTEGER NOT NULL,
    "page" INTEGER,
    "content" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PerwalianDocumentChunk_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "PerwalianDocument" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PerwalianChatSetting" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "provider" TEXT,
    "model" TEXT,
    "apiKeyCiphertext" TEXT,
    "systemPrompt" TEXT,
    "dailyQuestionLimit" INTEGER NOT NULL DEFAULT 20,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "PerwalianChatLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentEmail" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "sourcesJson" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "PerwalianDocument_order_idx" ON "PerwalianDocument"("order");

-- CreateIndex
CREATE INDEX "PerwalianDocumentChunk_documentId_chunkIndex_idx" ON "PerwalianDocumentChunk"("documentId", "chunkIndex");

-- CreateIndex
CREATE INDEX "PerwalianChatLog_studentEmail_createdAt_idx" ON "PerwalianChatLog"("studentEmail", "createdAt");
