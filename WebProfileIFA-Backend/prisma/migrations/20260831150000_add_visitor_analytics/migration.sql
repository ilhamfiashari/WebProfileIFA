-- CreateTable
CREATE TABLE "VisitorVisit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ipAddress" TEXT NOT NULL,
    "countryCode" TEXT,
    "country" TEXT,
    "region" TEXT,
    "city" TEXT,
    "latitude" REAL,
    "longitude" REAL,
    "timezone" TEXT,
    "path" TEXT NOT NULL,
    "referrer" TEXT,
    "userAgent" TEXT,
    "visitedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "VisitorVisit_visitedAt_idx" ON "VisitorVisit"("visitedAt");

-- CreateIndex
CREATE INDEX "VisitorVisit_ipAddress_idx" ON "VisitorVisit"("ipAddress");

-- CreateIndex
CREATE INDEX "VisitorVisit_path_idx" ON "VisitorVisit"("path");
