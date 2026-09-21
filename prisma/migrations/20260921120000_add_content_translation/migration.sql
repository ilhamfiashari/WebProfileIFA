-- CreateTable
CREATE TABLE "ContentTranslation" (
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "fields" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL,

    PRIMARY KEY ("entity", "entityId", "locale")
);
