-- RenameColumn (preserves existing data)
ALTER TABLE "Post" RENAME COLUMN "tag" TO "tags";

-- AlterTable
ALTER TABLE "Post" ADD COLUMN "categories" TEXT;
ALTER TABLE "Post" ADD COLUMN "seoTitle" TEXT;
ALTER TABLE "Post" ADD COLUMN "metaDescription" TEXT;
ALTER TABLE "Post" ADD COLUMN "scheduledAt" DATETIME;
