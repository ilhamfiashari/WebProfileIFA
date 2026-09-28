-- AlterTable
ALTER TABLE "ThesisStudentRequest" ADD COLUMN "scheme" TEXT NOT NULL DEFAULT 'Reguler';

-- AlterTable
ALTER TABLE "ScheduleBooking" ADD COLUMN "originInviteId" TEXT;

-- CreateTable
CREATE TABLE "ScheduleBookingInvite" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostBookingId" TEXT NOT NULL,
    "invitedStudentId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "respondedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ScheduleBookingInvite_hostBookingId_fkey" FOREIGN KEY ("hostBookingId") REFERENCES "ScheduleBooking" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ScheduleBookingInvite_invitedStudentId_fkey" FOREIGN KEY ("invitedStudentId") REFERENCES "ThesisStudent" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "ScheduleBooking_originInviteId_key" ON "ScheduleBooking"("originInviteId");

-- CreateIndex
CREATE UNIQUE INDEX "ScheduleBookingInvite_tokenHash_key" ON "ScheduleBookingInvite"("tokenHash");

-- CreateIndex
CREATE INDEX "ScheduleBookingInvite_invitedStudentId_idx" ON "ScheduleBookingInvite"("invitedStudentId");

-- CreateIndex
CREATE UNIQUE INDEX "ScheduleBookingInvite_hostBookingId_invitedStudentId_key" ON "ScheduleBookingInvite"("hostBookingId", "invitedStudentId");
