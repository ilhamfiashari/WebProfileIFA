-- AlterTable
ALTER TABLE "AdminUser" ADD COLUMN "totpLastUsedStep" INTEGER;
ALTER TABLE "AdminUser" ADD COLUMN "totpSecret" TEXT;

-- AlterTable
ALTER TABLE "UserSecuritySetting" ADD COLUMN "totpLastUsedStep" INTEGER;
ALTER TABLE "UserSecuritySetting" ADD COLUMN "totpSecret" TEXT;
