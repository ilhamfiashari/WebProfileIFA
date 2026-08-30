ALTER TABLE "Course" ADD COLUMN "institution" TEXT;
ALTER TABLE "Course" ADD COLUMN "image" TEXT;

DELETE FROM "Course"
WHERE "rowid" NOT IN (
  SELECT MIN("rowid")
  FROM "Course"
  GROUP BY LOWER(TRIM("name"))
);

CREATE UNIQUE INDEX "Course_name_key" ON "Course"("name");

INSERT OR IGNORE INTO "Course" (
  "id", "name", "code", "semester", "institution", "description", "image", "order", "published", "createdAt", "updatedAt"
) VALUES
  (
    'course-operating-systems',
    'Sistem Operasi',
    'IF25-12007',
    '2025/2026 Genap',
    'Institut Teknologi Sumatera',
    'Covers process management, memory, file systems, concurrency, and core operating-system architecture.',
    '/images/courses/operating-systems.webp',
    0, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  ),
  (
    'course-computing-fundamentals',
    'Pengenalan Komputasi',
    'WI25-00004',
    '2025/2026 Genap',
    'Institut Teknologi Sumatera',
    'Introduces computer systems, data representation, software concepts, and computational thinking.',
    '/images/courses/computing-fundamentals.webp',
    1, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  ),
  (
    'course-cryptography',
    'Kriptografi',
    'IF25-31019',
    '2025/2026 Genap',
    'Institut Teknologi Sumatera',
    'Explores classical and modern cryptography, symmetric and public-key systems, hashing, and digital signatures.',
    '/images/courses/cryptography.webp',
    2, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  ),
  (
    'course-selected-topics',
    'Kapita Selekta Informatika',
    'IF25-41031',
    '2025/2026 Ganjil',
    'Institut Teknologi Sumatera',
    'Examines selected and emerging topics in informatics through current research, discussion, and applied study.',
    '/images/courses/selected-topics.webp',
    3, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  ),
  (
    'course-computer-networks',
    'Jaringan Komputer',
    'IF25-21008',
    '2025/2026 Ganjil',
    'Institut Teknologi Sumatera',
    'Covers network architecture, protocols, addressing, routing, services, and practical troubleshooting.',
    '/images/courses/computer-networks.webp',
    4, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  ),
  (
    'course-digital-technology',
    'Dasar Teknologi Digital',
    'WI25-00002',
    '2025/2026 Ganjil',
    'Institut Teknologi Sumatera',
    'Introduces digital logic, data representation, electronic building blocks, and foundational digital systems.',
    '/images/courses/digital-technology.webp',
    5, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  ),
  (
    'course-final-project',
    'Tugas Akhir 1',
    'IF4001',
    '2024/2025 Genap',
    'Institut Teknologi Sumatera',
    'Guides research proposals, literature reviews, methodology, prototype planning, and academic communication.',
    '/images/courses/final-project.webp',
    6, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  ),
  (
    'course-embedded-systems',
    'Sistem Tertanam',
    'IF3029',
    '2024/2025 Genap',
    'Institut Teknologi Sumatera',
    'Covers microcontrollers, sensors, embedded programming, and hardware-software integration for smart devices.',
    '/images/courses/embedded-systems.webp',
    7, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  ),
  (
    'course-computer-software-2',
    'Pengantar Komputer dan Software 2',
    'KU0008',
    '2024/2025 Genap',
    'Institut Teknologi Sumatera',
    'Develops practical understanding of software workflows, data management, operating tools, and digital productivity.',
    '/images/courses/computer-software-2.webp',
    8, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  ),
  (
    'course-computer-software-1',
    'Pengantar Komputer dan Software 1',
    'KU0007',
    '2024/2025 Ganjil',
    'Institut Teknologi Sumatera',
    'Introduces computer hardware, software, operating environments, files, applications, and digital literacy.',
    '/images/courses/computer-software-1.webp',
    9, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  ),
  (
    'course-algorithms-programming',
    'Algoritma Pemrograman 1',
    'IF1121',
    '2024/2025 Ganjil',
    'Institut Teknologi Sumatera',
    'Builds foundations in algorithmic problem solving, control flow, data structures, and structured programming.',
    '/images/courses/algorithms-programming.webp',
    10, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  ),
  (
    'course-network-security',
    'Keamanan Jaringan',
    'IF4026',
    NULL,
    'Institut Teknologi Sumatera',
    'Studies network threats, secure protocols, firewalls, access control, monitoring, and incident mitigation.',
    '/images/courses/network-security.webp',
    11, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  ),
  (
    'course-field-practice',
    'Praktek Kerja Lapangan',
    'IF4004',
    '2020/2021 Genap',
    'Institut Teknologi Sumatera',
    'Connects academic knowledge with professional practice through supervised workplace projects and reporting.',
    '/images/courses/field-practice.webp',
    12, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  ),
  (
    'course-informatics-orientation',
    'Pengenalan Prodi Teknik Informatika',
    'IF1101',
    '2020/2021 Ganjil',
    'Institut Teknologi Sumatera',
    'Introduces the informatics curriculum, academic practices, professional ethics, research areas, and career paths.',
    '/images/courses/informatics-orientation.webp',
    13, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  ),
  (
    'course-software-security',
    'Keamanan dalam Perangkat Lunak',
    NULL,
    NULL,
    'Institut Teknologi Sumatera',
    'Covers secure software development, threat modeling, secure coding, vulnerability testing, and dependency security.',
    '/images/courses/software-security.webp',
    14, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  );
