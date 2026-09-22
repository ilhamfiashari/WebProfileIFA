-- Every existing "Bimbingan" activity that predates the mode field (and so
-- has no mode set) was always understood to be an in-person session — give
-- it that mode explicitly instead of leaving it null.
UPDATE "ScheduleActivity"
SET "bimbinganMode" = 'sync_luring'
WHERE "category" = 'Bimbingan' AND "bimbinganMode" IS NULL;
