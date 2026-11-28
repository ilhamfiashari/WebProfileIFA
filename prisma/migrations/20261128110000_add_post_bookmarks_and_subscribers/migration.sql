-- CreateTable
CREATE TABLE "PostBookmark" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "postId" TEXT NOT NULL,
    "userEmail" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PostBookmark_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BlogSubscriber" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Active' CHECK ("status" IN ('Active', 'Unsubscribed')),
    "unsubscribeTokenHash" TEXT NOT NULL,
    "subscribedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unsubscribedAt" DATETIME,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "PostBookmark_postId_userEmail_key" ON "PostBookmark"("postId", "userEmail");

-- CreateIndex
CREATE INDEX "PostBookmark_userEmail_createdAt_idx" ON "PostBookmark"("userEmail", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "BlogSubscriber_email_key" ON "BlogSubscriber"("email");

-- CreateIndex
CREATE UNIQUE INDEX "BlogSubscriber_unsubscribeTokenHash_key" ON "BlogSubscriber"("unsubscribeTokenHash");

-- CreateIndex
CREATE INDEX "BlogSubscriber_status_idx" ON "BlogSubscriber"("status");
