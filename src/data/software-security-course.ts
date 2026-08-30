export const SOFTWARE_SECURITY_SLUG = "keamanan-dalam-perangkat-lunak";

export const softwareSecurityReferences = {
  top10: {
    title: "OWASP Top 10:2025",
    url: "https://owasp.org/Top10/",
  },
  asvs: {
    title: "OWASP Application Security Verification Standard 5.0.0",
    url: "https://owasp.org/www-project-application-security-verification-standard/",
  },
  ssdf: {
    title: "NIST SP 800-218 — Secure Software Development Framework 1.1",
    url: "https://csrc.nist.gov/pubs/sp/800/218/final",
  },
  secureByDesign: {
    title: "CISA — Secure by Design",
    url: "https://www.cisa.gov/resources-tools/resources/secure-by-design",
  },
  cheatSheets: {
    title: "OWASP Cheat Sheet Series",
    url: "https://cheatsheetseries.owasp.org/",
  },
  threatModeling: {
    title: "OWASP Threat Modeling Cheat Sheet",
    url: "https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html",
  },
  wstg: {
    title: "OWASP Web Security Testing Guide",
    url: "https://owasp.org/www-project-web-security-testing-guide/latest/",
  },
  codeReview: {
    title: "OWASP Secure Code Review Cheat Sheet",
    url: "https://cheatsheetseries.owasp.org/cheatsheets/Secure_Code_Review_Cheat_Sheet.html",
  },
} as const;

export type SoftwareSecurityReferenceKey = keyof typeof softwareSecurityReferences;

export type SoftwareSecurityMeeting = {
  number: number;
  phase: string;
  title: string;
  overview: string;
  objectives: string[];
  topics: string[];
  activity: string;
  deliverable: string;
  assessment: string;
  references: SoftwareSecurityReferenceKey[];
};

export const softwareSecurityMeetings: SoftwareSecurityMeeting[] = [
  {
    number: 1,
    phase: "Fondasi",
    title: "Pengantar Keamanan Perangkat Lunak",
    overview:
      "Membangun pemahaman bahwa keamanan merupakan atribut kualitas perangkat lunak dan tanggung jawab sepanjang siklus hidup, bukan fitur tambahan pada akhir pengembangan.",
    objectives: [
      "Menjelaskan perbedaan kerentanan, ancaman, risiko, eksploitasi, dan kontrol keamanan.",
      "Mengidentifikasi dampak keamanan terhadap kerahasiaan, integritas, dan ketersediaan.",
      "Menjelaskan peran pengembang dalam menghasilkan perangkat lunak yang aman secara bawaan.",
    ],
    topics: [
      "Terminologi dasar application security dan software security",
      "CIA triad, aset, aktor ancaman, attack surface, dan trust boundary",
      "Security by design, secure by default, dan defense in depth",
      "Gambaran OWASP Top 10:2025, OWASP ASVS 5.0.0, dan NIST SSDF 1.1",
      "Etika, ruang lingkup, dan aturan laboratorium keamanan",
    ],
    activity:
      "Analisis singkat sebuah insiden perangkat lunak: petakan aset, kelemahan, ancaman, dampak, dan kontrol yang seharusnya tersedia.",
    deliverable: "Risk canvas satu halaman untuk aplikasi studi kasus yang dipilih kelompok.",
    assessment: "Kuis diagnostik dan ketepatan pemetaan istilah keamanan pada studi kasus.",
    references: ["top10", "asvs", "ssdf", "secureByDesign"],
  },
  {
    number: 2,
    phase: "Fondasi",
    title: "Secure SDLC dan Kebutuhan Keamanan",
    overview:
      "Mengintegrasikan aktivitas keamanan ke tahap perencanaan, analisis, desain, implementasi, pengujian, rilis, dan pemeliharaan perangkat lunak.",
    objectives: [
      "Memetakan praktik NIST SSDF ke proses pengembangan perangkat lunak.",
      "Menulis kebutuhan keamanan yang spesifik, terukur, dan dapat diuji.",
      "Menentukan acceptance criteria keamanan untuk sebuah user story.",
    ],
    topics: [
      "Perbedaan SDLC tradisional, secure SDLC, dan DevSecOps",
      "Kelompok praktik NIST SSDF: Prepare, Protect, Produce, dan Respond",
      "Security requirements, misuse case, dan abuse case",
      "Pemilihan tingkat verifikasi menggunakan OWASP ASVS",
      "Definition of Done dan security gate",
    ],
    activity:
      "Mengubah kebutuhan fungsional login, unggah berkas, dan administrasi pengguna menjadi kebutuhan keamanan serta acceptance criteria.",
    deliverable: "Security backlog berisi minimal delapan kebutuhan yang dapat diuji.",
    assessment:
      "Rubrik kualitas kebutuhan: jelas, relevan terhadap risiko, dapat diverifikasi, dan memiliki pemilik.",
    references: ["ssdf", "asvs", "secureByDesign"],
  },
  {
    number: 3,
    phase: "Analisis & Desain",
    title: "Threat Modeling dan Attack Surface",
    overview:
      "Menerapkan proses threat modeling yang berulang untuk memahami sistem, mengidentifikasi skenario serangan, menentukan mitigasi, dan memvalidasi hasilnya.",
    objectives: [
      "Membuat data flow diagram yang menunjukkan aset dan trust boundary.",
      "Mengidentifikasi ancaman menggunakan STRIDE dan abuse case.",
      "Memprioritaskan mitigasi berdasarkan kemungkinan dan dampak.",
    ],
    topics: [
      "Empat pertanyaan inti threat modeling",
      "Data flow diagram: entitas, proses, data store, aliran data, dan trust boundary",
      "STRIDE: spoofing, tampering, repudiation, information disclosure, denial of service, elevation of privilege",
      "Attack surface analysis dan entry point inventory",
      "Risk treatment: mitigate, avoid, transfer, dan accept",
    ],
    activity:
      "Workshop threat modeling pada aplikasi studi kasus dan peer review silang antarkelompok.",
    deliverable: "DFD, threat register, prioritas risiko, dan rencana mitigasi awal.",
    assessment: "Kelengkapan model, relevansi ancaman, dan keterujian mitigasi.",
    references: ["threatModeling", "asvs"],
  },
  {
    number: 4,
    phase: "Analisis & Desain",
    title: "Prinsip Desain dan Arsitektur Aman",
    overview:
      "Mengevaluasi keputusan arsitektur menggunakan prinsip least privilege, fail-safe defaults, complete mediation, separation of duties, dan minimisasi attack surface.",
    objectives: [
      "Menilai arsitektur berdasarkan prinsip desain keamanan.",
      "Merancang kontrol berlapis pada setiap trust boundary.",
      "Mendokumentasikan asumsi keamanan dan keputusan arsitektur.",
    ],
    topics: [
      "Least privilege, deny by default, dan complete mediation",
      "Defense in depth dan separation of duties",
      "Minimize attack surface dan economy of mechanism",
      "Secure defaults, tenant isolation, dan data segregation",
      "Security architecture decision record dan diagram kontrol",
    ],
    activity:
      "Architecture review terhadap rancangan monolitik atau layanan terdistribusi dengan fokus pada batas kepercayaan dan jalur data sensitif.",
    deliverable: "Security architecture diagram dan dua architecture decision records.",
    assessment: "Konsistensi kontrol dengan threat model serta kejelasan alasan setiap keputusan.",
    references: ["asvs", "top10", "secureByDesign"],
  },
  {
    number: 5,
    phase: "Kontrol Aplikasi",
    title: "Autentikasi dan Keamanan Kredensial",
    overview:
      "Merancang autentikasi yang tahan terhadap enumerasi pengguna, brute force, credential stuffing, pencurian kredensial, dan penyalahgunaan proses pemulihan akun.",
    objectives: [
      "Membedakan identity proofing, authentication, dan federation.",
      "Mendesain alur login serta pemulihan akun yang aman.",
      "Menilai penyimpanan kata sandi, MFA, passkey, dan proteksi serangan otomatis.",
    ],
    topics: [
      "Identitas digital, authenticator, dan authentication assurance",
      "Password hashing, salt, pepper, dan secret storage",
      "MFA, passkey, OAuth/OIDC secara konseptual",
      "Generic error, rate limiting, lockout, dan deteksi credential stuffing",
      "Secure account recovery dan re-authentication untuk aksi sensitif",
    ],
    activity:
      "Review alur autentikasi contoh, temukan kelemahan, lalu rancang sequence diagram versi yang diperkeras.",
    deliverable: "Authentication control checklist dan sequence diagram perbaikan.",
    assessment:
      "Ketepatan kontrol, penanganan failure mode, dan pengalaman pengguna yang proporsional.",
    references: ["asvs", "cheatSheets", "top10"],
  },
  {
    number: 6,
    phase: "Kontrol Aplikasi",
    title: "Otorisasi dan Manajemen Sesi",
    overview:
      "Membangun keputusan akses yang konsisten pada sisi server dan mengelola siklus hidup sesi agar tahan terhadap pengambilalihan maupun eskalasi hak akses.",
    objectives: [
      "Membedakan autentikasi, otorisasi, dan accounting.",
      "Menerapkan prinsip deny by default dan pemeriksaan akses per objek.",
      "Mengevaluasi keamanan cookie, token, timeout, rotasi, dan pencabutan sesi.",
    ],
    topics: [
      "RBAC, ABAC, ReBAC, dan policy-based access control",
      "Broken access control, IDOR/BOLA, dan privilege escalation",
      "Server-side enforcement dan complete mediation",
      "Session identifier, Secure, HttpOnly, SameSite, rotasi, dan invalidasi",
      "CSRF protection dan step-up authorization",
    ],
    activity:
      "Menyusun access-control matrix dan menguji skenario akses horizontal serta vertikal pada API simulasi.",
    deliverable: "Access-control matrix beserta negative test cases.",
    assessment: "Cakupan objek/aksi, konsistensi kebijakan, dan kualitas pengujian negatif.",
    references: ["asvs", "cheatSheets", "top10", "wstg"],
  },
  {
    number: 7,
    phase: "Secure Coding",
    title: "Validasi Input, Encoding, dan Pencegahan Injection",
    overview:
      "Mengendalikan data tidak tepercaya sejak masuk hingga digunakan oleh interpreter, database, browser, sistem operasi, maupun template engine.",
    objectives: [
      "Menerapkan validasi server-side berbasis allowlist dan batas bisnis.",
      "Memilih parameterization dan contextual output encoding yang tepat.",
      "Membedakan validasi, sanitasi, normalisasi, dan encoding.",
    ],
    topics: [
      "Trust boundary dan klasifikasi untrusted input",
      "SQL/NoSQL/OS command/template injection",
      "Cross-site scripting dan contextual output encoding",
      "File upload, path traversal, parser safety, dan ukuran sumber daya",
      "Parameterized query serta API aman dari framework",
    ],
    activity:
      "Secure coding lab pada contoh kode rentan: identifikasi data flow, perbaiki root cause, dan tambahkan regression test.",
    deliverable: "Patch kode, test keamanan, dan catatan alasan pemilihan kontrol.",
    assessment: "Perbaikan root cause, bukan sekadar pemblokiran payload contoh.",
    references: ["asvs", "top10", "cheatSheets", "codeReview"],
  },
  {
    number: 8,
    phase: "Evaluasi Tengah",
    title: "Studi Kasus Terintegrasi dan Ujian Tengah",
    overview:
      "Mengintegrasikan konsep pertemuan 1–7 melalui analisis sebuah aplikasi, mulai dari kebutuhan, threat model, desain kontrol, hingga secure coding.",
    objectives: [
      "Menghubungkan temuan teknis dengan risiko dan kebutuhan keamanan.",
      "Memilih mitigasi yang proporsional serta dapat diuji.",
      "Mengkomunikasikan analisis keamanan secara ringkas dan profesional.",
    ],
    topics: [
      "Review fondasi software security dan secure SDLC",
      "Validasi threat model serta attack surface",
      "Review autentikasi, otorisasi, sesi, dan injection",
      "Prioritas risiko dan traceability kontrol",
      "Teknik penulisan temuan keamanan",
    ],
    activity:
      "Ujian berbasis kasus dengan artefak arsitektur, kebutuhan, dan potongan kode yang harus dianalisis.",
    deliverable: "Laporan analisis individual dengan rekomendasi dan bukti pendukung.",
    assessment:
      "Ketepatan analisis, prioritas risiko, kelayakan mitigasi, dan kualitas komunikasi.",
    references: ["top10", "asvs", "ssdf"],
  },
  {
    number: 9,
    phase: "Kontrol Aplikasi",
    title: "Keamanan Web dan API Modern",
    overview:
      "Menganalisis risiko aplikasi web dan API menggunakan OWASP Top 10:2025 sebagai awareness baseline, dilanjutkan kontrol verifikasi yang lebih rinci.",
    objectives: [
      "Menjelaskan kategori risiko OWASP Top 10:2025 dan batas penggunaannya.",
      "Mengidentifikasi risiko pada endpoint, objek, fungsi, dan alur bisnis API.",
      "Mendesain kontrol keamanan pada transport, browser, API, dan konfigurasi.",
    ],
    topics: [
      "OWASP Top 10:2025 dan pemetaan ke akar masalah",
      "API inventory, object/function-level authorization, dan resource consumption",
      "CORS, CSP, security headers, TLS, dan cookie policy",
      "Mass assignment, SSRF, unsafe consumption of APIs, dan business-flow abuse",
      "Security misconfiguration dan hardening deployment",
    ],
    activity: "Menyusun API security checklist dan menguji konfigurasi contoh secara terkontrol.",
    deliverable: "API inventory, hasil review kontrol, dan rencana hardening prioritas.",
    assessment: "Cakupan endpoint, ketepatan risiko, dan keterlacakan terhadap ASVS/Top 10.",
    references: ["top10", "asvs", "wstg", "cheatSheets"],
  },
  {
    number: 10,
    phase: "Perlindungan Data",
    title: "Kriptografi Aplikasi dan Manajemen Rahasia",
    overview:
      "Menggunakan primitif kriptografi melalui library tepercaya dan mengelola kunci, secret, serta data sensitif sepanjang siklus hidupnya.",
    objectives: [
      "Memilih kontrol kriptografi sesuai tujuan keamanan.",
      "Menghindari desain kriptografi buatan sendiri dan penggunaan mode yang tidak tepat.",
      "Merancang penyimpanan, distribusi, rotasi, dan pencabutan secret.",
    ],
    topics: [
      "Encryption, hashing, MAC, digital signature, dan random number generation",
      "Data at rest, data in transit, dan field-level protection",
      "Key lifecycle dan penggunaan KMS/HSM secara konseptual",
      "Secrets management, environment configuration, dan pencegahan secret leakage",
      "Data classification, minimization, retention, dan secure deletion",
    ],
    activity:
      "Crypto design review: pilih mekanisme untuk beberapa kebutuhan dan identifikasi penyalahgunaan library pada contoh kode.",
    deliverable: "Data protection matrix dan key/secret lifecycle diagram.",
    assessment: "Kesesuaian tujuan dengan primitif, pengelolaan lifecycle, dan minimisasi data.",
    references: ["asvs", "top10", "cheatSheets"],
  },
  {
    number: 11,
    phase: "Supply Chain",
    title: "Keamanan Dependensi dan Rantai Pasok Perangkat Lunak",
    overview:
      "Mengelola risiko yang berasal dari library, package manager, build system, artifact, pipeline, dan layanan pihak ketiga.",
    objectives: [
      "Membuat inventaris komponen melalui software bill of materials.",
      "Mengevaluasi risiko dependensi berdasarkan konteks penggunaan.",
      "Mendesain kontrol integritas untuk source, build, artifact, dan deployment.",
    ],
    topics: [
      "Software supply chain failures dalam OWASP Top 10:2025",
      "Dependency pinning, lockfile, provenance, signature, dan trusted registry",
      "SCA, SBOM, transitive dependency, dan vulnerability intelligence",
      "Typosquatting, dependency confusion, compromised maintainer, dan malicious update",
      "Patch policy, exception handling, dan continuous monitoring",
    ],
    activity:
      "Menganalisis dependency manifest contoh, menghasilkan inventaris komponen, dan memprioritaskan tindakan perbaikan.",
    deliverable: "SBOM ringkas, dependency risk register, dan kebijakan pembaruan.",
    assessment:
      "Kelengkapan inventaris, prioritas berbasis konteks, dan kontrol integritas pipeline.",
    references: ["top10", "ssdf", "asvs"],
  },
  {
    number: 12,
    phase: "Ketahanan Operasional",
    title: "Error Handling, Logging, Monitoring, dan Resilience",
    overview:
      "Merancang penanganan kondisi gagal yang aman serta telemetri yang mendukung deteksi, investigasi, dan respons tanpa membocorkan data sensitif.",
    objectives: [
      "Menerapkan fail securely dan generic error response.",
      "Menentukan security events, konteks log, retensi, serta alert yang relevan.",
      "Menguji aplikasi terhadap exceptional conditions dan resource exhaustion.",
    ],
    topics: [
      "Mishandling of exceptional conditions pada OWASP Top 10:2025",
      "Centralized exception handling dan pencegahan information leakage",
      "Security logging, correlation ID, audit trail, dan log integrity",
      "Alert design, signal-to-noise ratio, dan runbook",
      "Timeout, retry, circuit breaker, rate limit, quota, dan graceful degradation",
    ],
    activity:
      "Mendesain logging schema dan menguji failure scenario seperti timeout, malformed input, dependency failure, dan limit exhaustion.",
    deliverable: "Logging-and-alerting matrix serta hasil chaos/failure test terkontrol.",
    assessment: "Kualitas sinyal, perlindungan data log, dan keamanan perilaku saat gagal.",
    references: ["top10", "asvs", "cheatSheets", "wstg"],
  },
  {
    number: 13,
    phase: "Verifikasi",
    title: "Security Testing: SAST, DAST, SCA, dan Pengujian Manual",
    overview:
      "Menyusun strategi verifikasi berlapis yang memadukan pengujian statis, dinamis, komposisi perangkat lunak, serta pengujian manual berbasis risiko.",
    objectives: [
      "Membedakan cakupan, kekuatan, dan keterbatasan setiap teknik pengujian.",
      "Menurunkan test case dari kebutuhan, threat model, dan ASVS.",
      "Memvalidasi temuan serta mengelola false positive dan false negative.",
    ],
    topics: [
      "SAST, DAST, IAST, SCA, secret scanning, dan fuzzing",
      "Risk-based security testing dan negative testing",
      "Test case traceability terhadap ASVS dan threat model",
      "Triase temuan, reproducibility, severity, dan evidence",
      "Regression test keamanan dan retesting",
    ],
    activity:
      "Menjalankan alat uji pada aplikasi latihan yang berizin, memvalidasi hasil secara manual, dan menulis satu temuan berkualitas.",
    deliverable: "Security test plan, bukti pengujian, dan laporan temuan terverifikasi.",
    assessment: "Reproducibility, akurasi dampak, kualitas bukti, dan rekomendasi root-cause fix.",
    references: ["wstg", "asvs", "ssdf", "cheatSheets"],
  },
  {
    number: 14,
    phase: "Verifikasi",
    title: "Secure Code Review dan DevSecOps Pipeline",
    overview:
      "Menggabungkan penilaian manusia yang memahami konteks bisnis dengan otomasi pipeline untuk mencegah security regression sejak pull request.",
    objectives: [
      "Melakukan review kode berbasis data flow, threat, dan business logic.",
      "Mendesain security checks yang proporsional pada CI/CD.",
      "Menentukan kebijakan gate, exception, evidence, dan ownership.",
    ],
    topics: [
      "Baseline review, diff-based review, dan threat-based review",
      "Source-to-sink analysis dan pemeriksaan trust boundary",
      "Review autentikasi, otorisasi, input, crypto, error, dan business logic",
      "Pipeline: linting, test, SAST, SCA, secret scan, artifact signing, dan deploy gate",
      "Security champion, pull-request checklist, dan metrics yang tidak mudah dimanipulasi",
    ],
    activity:
      "Peer secure code review pada pull request simulasi dan merancang pipeline keamanan untuk repository tersebut.",
    deliverable: "Review comments, patch perbaikan, dan diagram CI/CD dengan security gates.",
    assessment:
      "Kedalaman review, relevansi komentar, kualitas patch, dan keseimbangan gate dengan delivery flow.",
    references: ["codeReview", "ssdf", "asvs", "cheatSheets"],
  },
  {
    number: 15,
    phase: "Operasi & Perbaikan",
    title: "Vulnerability Management dan Incident Response",
    overview:
      "Mengelola kerentanan dari penemuan hingga penutupan dan menyiapkan respons terkoordinasi saat kelemahan perangkat lunak dieksploitasi.",
    objectives: [
      "Memprioritaskan kerentanan berdasarkan exploitability, exposure, asset, dan dampak bisnis.",
      "Menyusun alur disclosure, triage, remediation, retest, dan komunikasi.",
      "Menghasilkan pembelajaran insiden yang memperbaiki proses serta kontrol.",
    ],
    topics: [
      "Vulnerability intake, ownership, SLA, exception, dan risk acceptance",
      "CVSS sebagai salah satu input, bukan satu-satunya keputusan",
      "Coordinated vulnerability disclosure dan security advisory",
      "Incident lifecycle: prepare, detect, contain, eradicate, recover, dan learn",
      "Root-cause analysis, variant analysis, dan pembaruan secure SDLC",
    ],
    activity:
      "Tabletop exercise untuk kerentanan kritis pada aplikasi produksi, termasuk keputusan teknis dan komunikasi pemangku kepentingan.",
    deliverable:
      "Remediation plan, incident timeline, communication draft, dan daftar preventive actions.",
    assessment:
      "Prioritas berbasis risiko, kejelasan ownership, kelengkapan respons, dan kualitas pembelajaran.",
    references: ["ssdf", "asvs", "secureByDesign"],
  },
  {
    number: 16,
    phase: "Evaluasi Akhir",
    title: "Presentasi Proyek dan Evaluasi Keamanan End-to-End",
    overview:
      "Mendemonstrasikan penerapan keamanan sepanjang siklus hidup melalui artefak yang saling terlacak: kebutuhan, threat model, desain, implementasi, pengujian, dan rencana operasi.",
    objectives: [
      "Mempertahankan keputusan keamanan berdasarkan risiko dan bukti.",
      "Menunjukkan traceability dari ancaman menuju kontrol dan pengujian.",
      "Mengevaluasi efektivitas solusi serta menyusun rencana peningkatan.",
    ],
    topics: [
      "Review end-to-end secure software development",
      "Demonstrasi kontrol dan negative security tests",
      "Traceability matrix: requirement–threat–control–test–evidence",
      "Residual risk dan batasan solusi",
      "Retrospektif proses serta roadmap peningkatan keamanan",
    ],
    activity:
      "Presentasi dan demonstrasi proyek, tanya jawab teknis, peer review, serta refleksi individual.",
    deliverable:
      "Paket akhir proyek: laporan, source code, test evidence, traceability matrix, dan presentasi.",
    assessment:
      "Kualitas teknis, konsistensi artefak, validitas bukti, komunikasi, dan kemampuan menjawab risiko residual.",
    references: ["asvs", "ssdf", "top10", "secureByDesign"],
  },
];

export function getSoftwareSecurityMeeting(value: string | number) {
  const number = typeof value === "number" ? value : Number.parseInt(value, 10);
  return softwareSecurityMeetings.find((meeting) => meeting.number === number);
}
