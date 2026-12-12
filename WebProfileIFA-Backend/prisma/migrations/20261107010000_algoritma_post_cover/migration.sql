-- Gives "Belajar Algoritma dan Pemrograman dari Nol" a proper title cover for the blog cards.
-- Its image was an admin upload of the article's first diagram, so the card looked like a figure.
-- Guarded: only replaces an empty image or an /uploads/image/ upload. An image already under
-- /images/ (or any other path set later in the admin) is never touched, and a re-run is a no-op
-- because the new path no longer matches the guard.

UPDATE "Post"
SET "image" = '/images/blog/algoritma/cover.png',
    "updatedAt" = CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE "slug" = 'belajar-algoritma-dan-pemrograman-dari-nol'
  AND ("image" IS NULL OR TRIM("image") = '' OR "image" LIKE '/uploads/image/%');
