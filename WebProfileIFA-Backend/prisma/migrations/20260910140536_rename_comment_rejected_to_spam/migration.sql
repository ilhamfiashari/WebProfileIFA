-- Rename the Comment "Rejected" status value to "Spam" (cosmetic-only
-- schema comment change, so no column/table DDL needed — just the data).
UPDATE "Comment" SET "status" = 'Spam' WHERE "status" = 'Rejected';
