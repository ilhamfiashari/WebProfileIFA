CREATE TABLE "PerwalianStudent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nim" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "angkatan" INTEGER NOT NULL,
    "sks" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE UNIQUE INDEX "PerwalianStudent_nim_key" ON "PerwalianStudent"("nim");
CREATE UNIQUE INDEX "PerwalianStudent_email_key" ON "PerwalianStudent"("email");

CREATE TABLE "PerwalianStudentRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nim" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "angkatan" INTEGER NOT NULL,
    "sks" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "rejectionReason" TEXT,
    "reviewedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE INDEX "PerwalianStudentRequest_status_idx" ON "PerwalianStudentRequest"("status");
CREATE INDEX "PerwalianStudentRequest_nim_idx" ON "PerwalianStudentRequest"("nim");
CREATE INDEX "PerwalianStudentRequest_email_idx" ON "PerwalianStudentRequest"("email");
