-- CreateTable
CREATE TABLE "AdminRecoveryCode" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "adminId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "usedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AdminRecoveryCode_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "AdminUser" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "UserRecoveryCode" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "usedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_AdminSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "adminId" TEXT NOT NULL,
    "loginMethod" TEXT NOT NULL DEFAULT 'password',
    "userAgent" TEXT,
    "ipAddress" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" DATETIME NOT NULL,
    "revokedAt" DATETIME,
    "mfaRequired" BOOLEAN NOT NULL DEFAULT false,
    "mfaVerifiedAt" DATETIME,
    "stepUpUntil" DATETIME,
    "passphraseStepUpUntil" DATETIME,
    "stepUpAttempts" INTEGER NOT NULL DEFAULT 0,
    "otpHash" TEXT,
    "otpExpiresAt" DATETIME,
    "otpAttempts" INTEGER NOT NULL DEFAULT 0,
    "otpSendCount" INTEGER NOT NULL DEFAULT 0,
    "otpLastSentAt" DATETIME,
    "webauthnChallenge" TEXT,
    "webauthnChallengeExpiresAt" DATETIME,
    CONSTRAINT "AdminSession_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "AdminUser" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_AdminSession" ("adminId", "createdAt", "expiresAt", "id", "ipAddress", "lastSeenAt", "loginMethod", "mfaRequired", "mfaVerifiedAt", "otpAttempts", "otpExpiresAt", "otpHash", "otpLastSentAt", "otpSendCount", "revokedAt", "stepUpUntil", "userAgent", "webauthnChallenge", "webauthnChallengeExpiresAt") SELECT "adminId", "createdAt", "expiresAt", "id", "ipAddress", "lastSeenAt", "loginMethod", "mfaRequired", "mfaVerifiedAt", "otpAttempts", "otpExpiresAt", "otpHash", "otpLastSentAt", "otpSendCount", "revokedAt", "stepUpUntil", "userAgent", "webauthnChallenge", "webauthnChallengeExpiresAt" FROM "AdminSession";
DROP TABLE "AdminSession";
ALTER TABLE "new_AdminSession" RENAME TO "AdminSession";
CREATE INDEX "AdminSession_adminId_revokedAt_idx" ON "AdminSession"("adminId", "revokedAt");
CREATE TABLE "new_AdminUser" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    "passwordResetTokenHash" TEXT,
    "passwordResetExpiresAt" DATETIME,
    "mfaMethod" TEXT NOT NULL DEFAULT 'none',
    "totpSecret" TEXT,
    "totpLastUsedStep" INTEGER,
    "notifySecurityEmail" BOOLEAN NOT NULL DEFAULT true,
    "notifyNewLogin" BOOLEAN NOT NULL DEFAULT true,
    "notifyFailedAttempts" BOOLEAN NOT NULL DEFAULT true,
    "notifySecurityChanges" BOOLEAN NOT NULL DEFAULT true,
    "lastFailedAlertAt" DATETIME,
    "roleId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AdminUser_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_AdminUser" ("createdAt", "id", "mfaMethod", "passwordHash", "passwordResetExpiresAt", "passwordResetTokenHash", "roleId", "tokenVersion", "totpLastUsedStep", "totpSecret", "updatedAt", "username") SELECT "createdAt", "id", "mfaMethod", "passwordHash", "passwordResetExpiresAt", "passwordResetTokenHash", "roleId", "tokenVersion", "totpLastUsedStep", "totpSecret", "updatedAt", "username" FROM "AdminUser";
DROP TABLE "AdminUser";
ALTER TABLE "new_AdminUser" RENAME TO "AdminUser";
CREATE UNIQUE INDEX "AdminUser_username_key" ON "AdminUser"("username");
CREATE UNIQUE INDEX "AdminUser_passwordResetTokenHash_key" ON "AdminUser"("passwordResetTokenHash");
CREATE TABLE "new_UserSecuritySetting" (
    "email" TEXT NOT NULL PRIMARY KEY,
    "mfaMethod" TEXT NOT NULL DEFAULT 'none',
    "totpSecret" TEXT,
    "totpLastUsedStep" INTEGER,
    "passphraseHash" TEXT,
    "passphraseUpdatedAt" DATETIME,
    "notifySecurityEmail" BOOLEAN NOT NULL DEFAULT true,
    "notifyNewLogin" BOOLEAN NOT NULL DEFAULT true,
    "notifyFailedAttempts" BOOLEAN NOT NULL DEFAULT true,
    "notifySecurityChanges" BOOLEAN NOT NULL DEFAULT true,
    "lastFailedAlertAt" DATETIME,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_UserSecuritySetting" ("email", "mfaMethod", "totpLastUsedStep", "totpSecret", "updatedAt") SELECT "email", "mfaMethod", "totpLastUsedStep", "totpSecret", "updatedAt" FROM "UserSecuritySetting";
DROP TABLE "UserSecuritySetting";
ALTER TABLE "new_UserSecuritySetting" RENAME TO "UserSecuritySetting";
CREATE TABLE "new_UserSession" (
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
    "passphraseStepUpUntil" DATETIME,
    "stepUpAttempts" INTEGER NOT NULL DEFAULT 0,
    "otpHash" TEXT,
    "otpExpiresAt" DATETIME,
    "otpAttempts" INTEGER NOT NULL DEFAULT 0,
    "otpSendCount" INTEGER NOT NULL DEFAULT 0,
    "otpLastSentAt" DATETIME,
    "webauthnChallenge" TEXT,
    "webauthnChallengeExpiresAt" DATETIME
);
INSERT INTO "new_UserSession" ("createdAt", "email", "expiresAt", "id", "ipAddress", "lastSeenAt", "mfaRequired", "mfaVerifiedAt", "otpAttempts", "otpExpiresAt", "otpHash", "otpLastSentAt", "otpSendCount", "revokedAt", "stepUpUntil", "userAgent", "webauthnChallenge", "webauthnChallengeExpiresAt") SELECT "createdAt", "email", "expiresAt", "id", "ipAddress", "lastSeenAt", "mfaRequired", "mfaVerifiedAt", "otpAttempts", "otpExpiresAt", "otpHash", "otpLastSentAt", "otpSendCount", "revokedAt", "stepUpUntil", "userAgent", "webauthnChallenge", "webauthnChallengeExpiresAt" FROM "UserSession";
DROP TABLE "UserSession";
ALTER TABLE "new_UserSession" RENAME TO "UserSession";
CREATE INDEX "UserSession_email_revokedAt_idx" ON "UserSession"("email", "revokedAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "AdminRecoveryCode_codeHash_key" ON "AdminRecoveryCode"("codeHash");

-- CreateIndex
CREATE INDEX "AdminRecoveryCode_adminId_idx" ON "AdminRecoveryCode"("adminId");

-- CreateIndex
CREATE UNIQUE INDEX "UserRecoveryCode_codeHash_key" ON "UserRecoveryCode"("codeHash");

-- CreateIndex
CREATE INDEX "UserRecoveryCode_email_idx" ON "UserRecoveryCode"("email");
