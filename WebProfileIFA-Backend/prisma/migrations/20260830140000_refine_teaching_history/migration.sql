ALTER TABLE "Course" ADD COLUMN "classification" TEXT NOT NULL DEFAULT 'Pilihan';

DELETE FROM "Course"
WHERE LOWER(TRIM("name")) IN (
  'tugas akhir 1',
  'tugas akhir 2',
  'praktek kerja lapangan',
  'praktik kerja lapangan',
  'pkl'
);

UPDATE "Course"
SET "name" = 'Algoritma dan Pemrograman'
WHERE LOWER(TRIM("name")) = 'algoritma pemrograman 1';

UPDATE "Course"
SET "classification" = CASE
  WHEN LOWER(TRIM("name")) IN (
    'algoritma dan pemrograman',
    'jaringan komputer',
    'keamanan dalam perangkat lunak',
    'keamanan siber',
    'kriptografi',
    'sistem operasi',
    'pengantar komputer dan software 1',
    'pengantar komputer dan software 2',
    'dasar teknologi digital',
    'pengenalan komputasi',
    'pengenalan prodi',
    'pengenalan prodi teknik informatika'
  ) THEN 'Wajib'
  ELSE 'Pilihan'
END;

INSERT OR IGNORE INTO "Course" (
  "id", "name", "institution", "description", "image", "classification",
  "order", "published", "createdAt", "updatedAt"
) VALUES (
  'course-keamanan-siber',
  'Keamanan Siber',
  'Institut Teknologi Sumatera',
  'Covers cybersecurity principles, threat analysis, system defense, incident response, and digital asset protection.',
  '/images/courses/cybersecurity.webp',
  'Wajib',
  3,
  1,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO "Course" (
  "id", "name", "institution", "description", "image", "classification",
  "order", "published", "createdAt", "updatedAt"
) VALUES (
  'course-pemrograman-web',
  'Pemrograman Web',
  'Institut Teknologi Sumatera',
  'Covers web application development, responsive interfaces, client and server programming, APIs, and data management.',
  '/images/courses/web-programming.webp',
  'Pilihan',
  14,
  1,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
);

UPDATE "Course"
SET "order" = CASE LOWER(TRIM("name"))
  WHEN 'algoritma dan pemrograman' THEN 0
  WHEN 'jaringan komputer' THEN 1
  WHEN 'keamanan dalam perangkat lunak' THEN 2
  WHEN 'keamanan siber' THEN 3
  WHEN 'kriptografi' THEN 4
  WHEN 'sistem operasi' THEN 5
  WHEN 'pengantar komputer dan software 1' THEN 6
  WHEN 'pengantar komputer dan software 2' THEN 7
  WHEN 'dasar teknologi digital' THEN 8
  WHEN 'pengenalan komputasi' THEN 9
  WHEN 'pengenalan prodi teknik informatika' THEN 10
  WHEN 'kapita selekta informatika' THEN 11
  WHEN 'sistem tertanam' THEN 12
  WHEN 'keamanan jaringan' THEN 13
  WHEN 'pemrograman web' THEN 14
  ELSE "order"
END;
