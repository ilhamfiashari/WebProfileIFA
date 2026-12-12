-- AlterTable
ALTER TABLE "AdminSecurityEvent" ADD COLUMN "city" TEXT;
ALTER TABLE "AdminSecurityEvent" ADD COLUMN "country" TEXT;
ALTER TABLE "AdminSecurityEvent" ADD COLUMN "countryCode" TEXT;
ALTER TABLE "AdminSecurityEvent" ADD COLUMN "region" TEXT;

-- AlterTable
ALTER TABLE "UserSecurityEvent" ADD COLUMN "city" TEXT;
ALTER TABLE "UserSecurityEvent" ADD COLUMN "country" TEXT;
ALTER TABLE "UserSecurityEvent" ADD COLUMN "countryCode" TEXT;
ALTER TABLE "UserSecurityEvent" ADD COLUMN "region" TEXT;
