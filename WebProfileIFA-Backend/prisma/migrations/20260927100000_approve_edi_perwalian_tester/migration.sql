-- Edi Mulyadi is an explicitly approved Perwalian test account. His
-- verified Google address is personal, so access must come from this exact
-- allow-list entry rather than relaxing the campus-email registration rule.
-- The cohort year is unknown; 0 is displayed as "Data belum tersedia".
INSERT INTO "PerwalianStudent" ("id", "nim", "email", "angkatan", "sks", "createdAt", "updatedAt")
SELECT 'perwalian-tester-edi-mulyadi', '122128123', 'edi.mulyadi3432@gmail.com', 0, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (
    SELECT 1 FROM "PerwalianStudent"
    WHERE "email" = 'edi.mulyadi3432@gmail.com' OR "nim" = '122128123'
);
