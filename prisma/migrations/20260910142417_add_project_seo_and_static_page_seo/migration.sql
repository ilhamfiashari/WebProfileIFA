-- AlterTable
ALTER TABLE "Project" ADD COLUMN "metaDescription" TEXT;
ALTER TABLE "Project" ADD COLUMN "seoTitle" TEXT;

-- CreateTable
CREATE TABLE "StaticPageSeo" (
    "pageKey" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT,
    "description" TEXT,
    "updatedAt" DATETIME NOT NULL
);

