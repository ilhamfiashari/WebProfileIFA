ALTER TABLE "AdminUser" ADD COLUMN "passwordResetTokenHash" TEXT;
ALTER TABLE "AdminUser" ADD COLUMN "passwordResetExpiresAt" DATETIME;

CREATE UNIQUE INDEX "AdminUser_passwordResetTokenHash_key"
ON "AdminUser"("passwordResetTokenHash");
