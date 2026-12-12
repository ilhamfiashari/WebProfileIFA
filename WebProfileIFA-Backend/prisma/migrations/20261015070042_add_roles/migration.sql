-- CreateTable
CREATE TABLE "Role" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- Seed the one system role. AdminUser.roleId doesn't exist as a column yet
-- at this point in the migration (added below by the AdminUser rebuild), so
-- the row is inserted here and the backfill UPDATE runs at the very end,
-- once the rebuilt AdminUser table (with its roleId column) is in place.
INSERT INTO "Role" ("id", "name", "description", "category", "isSystem", "isActive", "createdAt", "updatedAt")
VALUES ('role_super_admin_seed', 'Super Admin', 'Akses penuh ke seluruh modul admin panel.', 'Sistem', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- CreateTable
CREATE TABLE "RoleModulePermission" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "roleId" TEXT NOT NULL,
    "moduleKey" TEXT NOT NULL,
    "canView" BOOLEAN NOT NULL DEFAULT true,
    "canEdit" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "RoleModulePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RoleUploadPolicy" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "roleId" TEXT NOT NULL,
    "allowedExtensionsCsv" TEXT NOT NULL DEFAULT '',
    "maxUploadSizeMb" INTEGER NOT NULL DEFAULT 10,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RoleUploadPolicy_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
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
    "roleId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AdminUser_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_AdminUser" ("createdAt", "id", "mfaMethod", "passwordHash", "passwordResetExpiresAt", "passwordResetTokenHash", "tokenVersion", "totpLastUsedStep", "totpSecret", "updatedAt", "username") SELECT "createdAt", "id", "mfaMethod", "passwordHash", "passwordResetExpiresAt", "passwordResetTokenHash", "tokenVersion", "totpLastUsedStep", "totpSecret", "updatedAt", "username" FROM "AdminUser";
DROP TABLE "AdminUser";
ALTER TABLE "new_AdminUser" RENAME TO "AdminUser";
CREATE UNIQUE INDEX "AdminUser_username_key" ON "AdminUser"("username");
CREATE UNIQUE INDEX "AdminUser_passwordResetTokenHash_key" ON "AdminUser"("passwordResetTokenHash");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Role_name_key" ON "Role"("name");

-- CreateIndex
CREATE UNIQUE INDEX "RoleModulePermission_roleId_moduleKey_key" ON "RoleModulePermission"("roleId", "moduleKey");

-- CreateIndex
CREATE UNIQUE INDEX "RoleUploadPolicy_roleId_key" ON "RoleUploadPolicy"("roleId");

-- Backfill: every pre-existing AdminUser (there is no self-serve admin
-- signup, so this only ever touches accounts created before this migration)
-- becomes Super Admin, so no admin account is ever left without a role.
UPDATE "AdminUser" SET "roleId" = 'role_super_admin_seed' WHERE "roleId" IS NULL;
