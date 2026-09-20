-- CreateTable
CREATE TABLE "UserSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "userAgent" TEXT,
    "ipAddress" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" DATETIME NOT NULL,
    "revokedAt" DATETIME,
    "mfaRequired" BOOLEAN NOT NULL DEFAULT false,
    "mfaVerifiedAt" DATETIME,
    "stepUpUntil" DATETIME,
    "otpHash" TEXT,
    "otpExpiresAt" DATETIME,
    "otpAttempts" INTEGER NOT NULL DEFAULT 0,
    "otpSendCount" INTEGER NOT NULL DEFAULT 0,
    "otpLastSentAt" DATETIME,
    "webauthnChallenge" TEXT,
    "webauthnChallengeExpiresAt" DATETIME
);

-- CreateTable
CREATE TABLE "UserSecuritySetting" (
    "email" TEXT NOT NULL PRIMARY KEY,
    "mfaMethod" TEXT NOT NULL DEFAULT 'none',
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "UserPasskey" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "credentialId" TEXT NOT NULL,
    "publicKey" TEXT NOT NULL,
    "counter" INTEGER NOT NULL DEFAULT 0,
    "transports" TEXT,
    "deviceName" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" DATETIME
);

-- CreateTable
CREATE TABLE "AccountDeletionRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "nim" TEXT,
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" DATETIME
);

-- AlterTable
-- Plain ADD COLUMN (instead of Prisma's table-rebuild) so the live
-- ThesisStudent table and its cascading children are never recreated.
ALTER TABLE "ThesisStudent" ADD COLUMN "notifyEmailEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "ThesisStudent" ADD COLUMN "notifyReminderEnabled" BOOLEAN NOT NULL DEFAULT true;

-- CreateIndex
CREATE INDEX "UserSession_email_revokedAt_idx" ON "UserSession"("email", "revokedAt");

-- CreateIndex
CREATE UNIQUE INDEX "UserPasskey_credentialId_key" ON "UserPasskey"("credentialId");

-- CreateIndex
CREATE INDEX "UserPasskey_email_idx" ON "UserPasskey"("email");

-- CreateIndex
CREATE INDEX "AccountDeletionRequest_email_status_idx" ON "AccountDeletionRequest"("email", "status");

-- CreateIndex
CREATE INDEX "AccountDeletionRequest_status_idx" ON "AccountDeletionRequest"("status");
