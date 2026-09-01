CREATE TABLE "CourseMaterial" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "courseId" TEXT NOT NULL,
    "meetingNumber" INTEGER NOT NULL,
    "phase" TEXT,
    "title" TEXT NOT NULL,
    "overview" TEXT NOT NULL DEFAULT '',
    "objectives" TEXT NOT NULL DEFAULT '',
    "topics" TEXT NOT NULL DEFAULT '',
    "activity" TEXT NOT NULL DEFAULT '',
    "deliverable" TEXT NOT NULL DEFAULT '',
    "assessment" TEXT NOT NULL DEFAULT '',
    "readingScope" TEXT,
    "references" TEXT NOT NULL DEFAULT '',
    "materialUrl" TEXT,
    "releaseAt" DATETIME,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CourseMaterial_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "CourseMaterial_courseId_meetingNumber_key"
ON "CourseMaterial"("courseId", "meetingNumber");

CREATE INDEX "CourseMaterial_courseId_published_meetingNumber_idx"
ON "CourseMaterial"("courseId", "published", "meetingNumber");

-- Menjadikan rancangan 16 pertemuan Keamanan dalam Perangkat Lunak yang sudah
-- tampil di situs sebagai data awal CMS. Isi terperinci tetap dipertahankan oleh
-- frontend dan akan disimpan ke database ketika admin melakukan penyuntingan.
INSERT INTO "CourseMaterial" (
  "id", "courseId", "meetingNumber", "phase", "title", "releaseAt",
  "published", "createdAt", "updatedAt"
)
SELECT 'software-security-meeting-01', "id", 1, 'Fondasi', 'Konsep Perangkat Lunak dan Keamanan', 1788364800000, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP FROM "Course" WHERE LOWER(TRIM("name")) = 'keamanan dalam perangkat lunak'
UNION ALL SELECT 'software-security-meeting-02', "id", 2, 'Fondasi', 'Masalah Keamanan Perangkat Lunak', 1788969600000, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP FROM "Course" WHERE LOWER(TRIM("name")) = 'keamanan dalam perangkat lunak'
UNION ALL SELECT 'software-security-meeting-03', "id", 3, 'Fondasi', 'Ancaman terhadap Keamanan', 1789574400000, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP FROM "Course" WHERE LOWER(TRIM("name")) = 'keamanan dalam perangkat lunak'
UNION ALL SELECT 'software-security-meeting-04', "id", 4, 'Metrik & Estimasi', 'Metrik Keamanan Perangkat Lunak', 1790179200000, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP FROM "Course" WHERE LOWER(TRIM("name")) = 'keamanan dalam perangkat lunak'
UNION ALL SELECT 'software-security-meeting-05', "id", 5, 'Metrik & Estimasi', 'Estimasi Keamanan Perangkat Lunak', 1790784000000, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP FROM "Course" WHERE LOWER(TRIM("name")) = 'keamanan dalam perangkat lunak'
UNION ALL SELECT 'software-security-meeting-06', "id", 6, 'Membangun Sistem Aman', 'Arsitektur Perangkat Lunak yang Aman', 1791388800000, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP FROM "Course" WHERE LOWER(TRIM("name")) = 'keamanan dalam perangkat lunak'
UNION ALL SELECT 'software-security-meeting-07', "id", 7, 'Membangun Sistem Aman', 'Penjaminan Keamanan Perangkat Lunak', 1791993600000, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP FROM "Course" WHERE LOWER(TRIM("name")) = 'keamanan dalam perangkat lunak'
UNION ALL SELECT 'software-security-meeting-08', "id", 8, 'Membangun Sistem Aman', 'Proses Pengembangan Perangkat Lunak yang Aman', 1792598400000, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP FROM "Course" WHERE LOWER(TRIM("name")) = 'keamanan dalam perangkat lunak'
UNION ALL SELECT 'software-security-meeting-09', "id", 9, 'Pengujian Keamanan', 'Pengujian Keamanan Perangkat Lunak', 1793203200000, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP FROM "Course" WHERE LOWER(TRIM("name")) = 'keamanan dalam perangkat lunak'
UNION ALL SELECT 'software-security-meeting-10', "id", 10, 'Pengujian Keamanan', 'Studi Kasus Penerapan Pengujian Keamanan', 1793808000000, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP FROM "Course" WHERE LOWER(TRIM("name")) = 'keamanan dalam perangkat lunak'
UNION ALL SELECT 'software-security-meeting-11', "id", 11, 'Penerapan & Tata Kelola', 'Studi Kasus Penerapan Keamanan', 1794412800000, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP FROM "Course" WHERE LOWER(TRIM("name")) = 'keamanan dalam perangkat lunak'
UNION ALL SELECT 'software-security-meeting-12', "id", 12, 'Penerapan & Tata Kelola', 'Pengetahuan, Manajemen, dan Tata Kelola Keamanan', 1795017600000, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP FROM "Course" WHERE LOWER(TRIM("name")) = 'keamanan dalam perangkat lunak'
UNION ALL SELECT 'software-security-meeting-13', "id", 13, 'Riset & Arah Masa Depan', 'Tren Riset Estimasi Keamanan', 1795622400000, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP FROM "Course" WHERE LOWER(TRIM("name")) = 'keamanan dalam perangkat lunak'
UNION ALL SELECT 'software-security-meeting-14', "id", 14, 'Verifikasi', 'Secure Code Review dan DevSecOps Pipeline', 1796227200000, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP FROM "Course" WHERE LOWER(TRIM("name")) = 'keamanan dalam perangkat lunak'
UNION ALL SELECT 'software-security-meeting-15', "id", 15, 'Operasi & Perbaikan', 'Vulnerability Management dan Incident Response', 1796832000000, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP FROM "Course" WHERE LOWER(TRIM("name")) = 'keamanan dalam perangkat lunak'
UNION ALL SELECT 'software-security-meeting-16', "id", 16, 'Evaluasi Akhir', 'Presentasi Proyek dan Evaluasi Keamanan End-to-End', 1797436800000, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP FROM "Course" WHERE LOWER(TRIM("name")) = 'keamanan dalam perangkat lunak';
