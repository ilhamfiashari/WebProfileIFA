CREATE TABLE "ScheduleActivity" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'Perkuliahan',
    "dayOfWeek" INTEGER NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "className" TEXT,
    "location" TEXT,
    "startDate" DATETIME NOT NULL,
    "recurrenceWeeks" INTEGER NOT NULL DEFAULT 16,
    "order" INTEGER NOT NULL DEFAULT 0,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

INSERT INTO "ScheduleActivity" (
  "id", "title", "category", "dayOfWeek", "startTime", "endTime",
  "className", "location", "startDate", "recurrenceWeeks", "order",
  "published", "createdAt", "updatedAt"
) VALUES
  ('schedule-kapita-selekta-ra', 'Kapita Selekta', 'Perkuliahan', 2, '09:20', '12:00', 'RA', 'GK2 206', 1788134400000, 16, 1, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('schedule-lab-mm-tpb3-t56', 'T56 – LAB MM TPB 3', 'Praktikum', 2, '15:00', '16:40', 'T56', 'LABTEK 3 Lt. 2', 1788134400000, 16, 2, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('schedule-rapat-prodi', 'Rapat Prodi', 'Rapat', 3, '10:10', '12:30', NULL, NULL, 1788134400000, 16, 3, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('schedule-keamanan-perangkat-lunak-r', 'Keamanan Dalam Perangkat Lunak', 'Perkuliahan', 4, '09:20', '12:00', 'R', 'GK2 304', 1788134400000, 16, 4, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('schedule-jaringan-komputer-rd', 'Jaringan Komputer', 'Perkuliahan', 4, '13:55', '15:40', 'RD', 'F004', 1788134400000, 16, 5, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('schedule-lab-mm-tpb3-t12', 'T12 – LAB MM TPB 3', 'Praktikum', 5, '10:20', '12:00', 'T12', 'LABTEK 3 Lt. 2', 1788134400000, 16, 6, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('schedule-jaringan-komputer-rc', 'Jaringan Komputer', 'Perkuliahan', 5, '13:00', '14:45', 'RC', 'GK2 303', 1788134400000, 16, 7, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('schedule-bimbingan-senin', 'Bimbingan Mahasiswa', 'Bimbingan', 1, '11:00', '13:00', NULL, NULL, 1788134400000, 16, 8, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('schedule-bimbingan-jumat', 'Bimbingan Mahasiswa', 'Bimbingan', 5, '15:00', '17:00', NULL, NULL, 1788134400000, 16, 9, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
