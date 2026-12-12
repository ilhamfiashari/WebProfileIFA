-- CreateTable
CREATE TABLE "QualityDocument" (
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
    "chunkCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "QualityChatSetting" (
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
CREATE TABLE "QualityChatLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "adminUsername" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "sourcesJson" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "QualityDocument_order_idx" ON "QualityDocument"("order");

-- CreateIndex
CREATE INDEX "QualityChatLog_createdAt_idx" ON "QualityChatLog"("createdAt");
