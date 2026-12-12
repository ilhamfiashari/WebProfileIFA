-- Edi Mulyadi's PerwalianStudent row was inserted directly (see the
-- perwalian-tester-edi-mulyadi migration), bypassing the normal
-- request/approve flow — so he never got a PerwalianStudentRequest row and
-- was invisible in the admin "Mahasiswa" tab, which lists requests, not the
-- allow-list table directly. This backfills a matching already-Approved
-- request so the admin view reflects reality.
INSERT INTO "PerwalianStudentRequest" ("id", "nim", "email", "angkatan", "sks", "locale", "status", "reviewedAt", "createdAt", "updatedAt")
SELECT 'perwalian-tester-edi-mulyadi-request', '122128123', 'edi.mulyadi3432@gmail.com', 0, NULL, 'id', 'Approved', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (
    SELECT 1 FROM "PerwalianStudentRequest"
    WHERE "email" = 'edi.mulyadi3432@gmail.com'
);
