-- CreateTable
CREATE TABLE "SiteUser" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "picture" TEXT,
    "loginCount" INTEGER NOT NULL DEFAULT 1,
    "firstLoginAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastLoginAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastLogoutAt" DATETIME,
    "lastIp" TEXT,
    "lastCountryCode" TEXT,
    "lastCountry" TEXT,
    "lastRegion" TEXT,
    "lastCity" TEXT,
    "lastLatitude" REAL,
    "lastLongitude" REAL,
    "lastTimezone" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "SiteUser_email_key" ON "SiteUser"("email");

-- CreateIndex
CREATE INDEX "SiteUser_lastLoginAt_idx" ON "SiteUser"("lastLoginAt");
