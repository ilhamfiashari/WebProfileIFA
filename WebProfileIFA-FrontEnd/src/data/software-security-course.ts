export const SOFTWARE_SECURITY_SLUG = "keamanan-dalam-perangkat-lunak";

export const softwareSecurityTextbook = {
  citation:
    "Khan, S. A., Kumar, R., & Khan, R. A. (2023). Software Security: Concepts & Practices. Boca Raton: Chapman & Hall/CRC Press.",
  title: "Software Security: Concepts & Practices",
} as const;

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
  /** Bab dan rentang halaman buku acuan yang dibahas pada pertemuan ini (Pertemuan 1–13). */
  readingScope?: string;
  /** Referensi eksternal tambahan (dipakai pada pertemuan yang belum mengikuti buku acuan, Pertemuan 14–16). */
  references?: SoftwareSecurityReferenceKey[];
  customReferences?: { title: string; url: string }[];
  releaseAt?: string;
  files?: { id: string; originalName: string | null; materialId: string }[];
};

export const softwareSecurityMeetings: SoftwareSecurityMeeting[] = [
  {
    number: 1,
    phase: "Fondasi",
    title: "Konsep Perangkat Lunak dan Keamanan",
    overview:
      "Apa itu keamanan, kenapa harus dipikirkan sejak awal, dan bagaimana cara mengukurnya.",
    objectives: [
      "Menjelaskan pengertian keamanan secara umum serta alasan evaluasi keamanan menjadi penting.",
      "Menguraikan komponen, karakteristik, dan jenis keamanan dalam konteks perangkat lunak.",
      "Membantah mitos-mitos keamanan software dengan argumen teknis yang masuk akal.",
      "Menjelaskan posisi Software Security Assurance di dalam siklus hidup pengembangan.",
      "Menjelaskan peran model dan metrik keamanan sebagai alat ukur yang objektif.",
    ],
    topics: [
      "Akar sejarah regulasi keamanan komputer, dari Computer Security Act 1987 sampai lahirnya Common Criteria",
      "Perspektif software: kenapa keamanan perangkat lunak berbeda dari keamanan jaringan",
      "Komponen keamanan: CIA triad ditambah authentication, authorization, auditing, privacy, dan non-repudiation",
      "Sepuluh karakteristik yang menandai software layak disebut aman",
      "Lima cabang keamanan komputer serta tujuh mitos keamanan yang masih dipercaya",
      "Software Security Assurance dan metrik: cara menjamin keamanan lalu menerjemahkannya jadi angka",
    ],
    activity:
      "Diskusi kelompok membongkar tujuh mitos keamanan dengan bukti insiden nyata, dilanjutkan pemetaan pelanggaran CIA pada aplikasi sehari-hari dan audit mini proyek kuliah memakai sepuluh karakteristik software aman.",
    deliverable:
      "Laporan audit mini: skor sepuluh karakteristik software aman untuk satu proyek kuliah, lengkap dengan satu paragraf rencana perbaikan.",
    assessment:
      "Kuis pilihan ganda berbasis Objective-Type Questions Bab 1 mengenai CIA triad, kontrol keamanan, dan mitos keamanan.",
    readingScope: "Bab 1, hal. 1–22",
  },
  {
    number: 2,
    phase: "Fondasi",
    title: "Masalah Keamanan Perangkat Lunak",
    overview:
      "Tiga akar penyebab kerawanan software dan kerangka manajemen risiko yang dipakai untuk menanganinya.",
    objectives: [
      "Menjelaskan tiga penyebab utama munculnya masalah keamanan perangkat lunak.",
      "Membedakan mekanisme extensibility white-box, gray-box, dan black-box.",
      "Menguraikan faktor-faktor yang membuat keamanan software bertahan jangka panjang.",
      "Menjelaskan enam tahap Cigital's Risk Management Framework.",
      "Mengaitkan pendekatan security engineering dengan dampak sosial yang ditimbulkannya.",
    ],
    topics: [
      "Tiga akar masalah: connectivity, extensibility, dan complexity sebagai sumber utama kerawanan",
      "Mekanisme extensibility white-box, gray-box, dan black-box beserta risikonya",
      "Faktor keberlanjutan keamanan: risk management, point of interaction, dan penguasaan pengetahuan",
      "Security touchpoints: titik sentuh keamanan yang ditempelkan pada tiap artefak pengembangan",
      "Cigital Risk Management Framework: enam tahap yang berputar terus-menerus",
      "Security engineering sebagai bagian rekayasa, bukan sekadar tambalan",
    ],
    activity:
      "Studi kasus menelusuri akar penyebab satu insiden keamanan nyata di Indonesia, simulasi menjalankan Cigital RMF pada aplikasi presensi sederhana, dan debat kelompok soal untung-rugi extensibility yang terbuka.",
    deliverable:
      "Perhitungan dependency proyek kuliah sendiri berikut diskusi seberapa banyak paket pihak ketiga yang benar-benar dikenali tim.",
    assessment:
      "Kuis pilihan ganda dari materi Subbab 2.3–2.5 mengenai penyebab kerawanan, RMF, dan pengelolaan risiko berulang.",
    readingScope: "Bab 2, hal. 23–48",
  },
  {
    number: 3,
    phase: "Fondasi",
    title: "Ancaman terhadap Keamanan",
    overview:
      "Mengenali jenis ancaman, memetakan kerentanan, menilai dampaknya, lalu menyusun strategi perlindungan yang masuk akal.",
    objectives: [
      "Menjelaskan pengertian ancaman dan membedakan jenis-jenisnya secara sistematis.",
      "Menguraikan atribut keamanan informasi yang menjadi sasaran ancaman.",
      "Mengklasifikasikan ancaman berdasarkan kerentanan umum dan tingkat risikonya.",
      "Membaca daftar CWE Top 25 serta menjelaskan cara penyusunannya.",
      "Melakukan analisis dampak ancaman dalam kerangka penilaian risiko.",
      "Membandingkan berbagai strategi perlindungan dan mitigasi ancaman.",
    ],
    topics: [
      "Definisi ancaman sebagai hierarki: cara mengelompokkan potensi kerugian",
      "Ancaman fisik dan non-fisik, dari kebakaran dan bencana alam sampai trojan, keylogger, dan DDoS",
      "Klasifikasi kerentanan: injection flaw, XSS, CSRF, broken authentication, dan sejenisnya",
      "CWE Top 25: daftar kelemahan paling berdampak susunan MITRE bersama NIST dan NVD",
      "Analisis dampak: menilai seberapa besar kerugian yang mungkin timbul dari tiap risiko",
      "Lima strategi mitigasi yang bisa langsung diterapkan organisasi",
    ],
    activity:
      "Audit ancaman fisik dan non-fisik pada satu layanan digital kampus, pembedahan satu entri CWE Top 25 lengkap dengan contoh kode rentan dan perbaikannya, serta simulasi role-play sebagai penyerang untuk memetakan skenario penyalahgunaan.",
    deliverable:
      "Matriks dampak berisi lima aset penting sebuah sistem, dengan penilaian dampak terhadap confidentiality, integrity, dan availability untuk tiap aset.",
    assessment:
      "Kuis pilihan ganda dari Objective-Type Questions Bab 3 mengenai klasifikasi kerentanan, CWE Top 25, dan strategi mitigasi.",
    readingScope: "Bab 3, hal. 49–72",
  },
  {
    number: 4,
    phase: "Metrik & Estimasi",
    title: "Metrik Keamanan Perangkat Lunak",
    overview:
      "Mengubah keamanan dari opini jadi angka yang bisa dipertanggungjawabkan, lalu memakainya untuk mengambil keputusan.",
    objectives: [
      "Menjelaskan alasan pengukuran kuantitatif menjadi tulang punggung pembangunan software yang aman.",
      "Menyebutkan dan menjelaskan atribut metrik keamanan yang baik.",
      "Mengidentifikasi metrik keamanan yang sesuai untuk tiap fase siklus hidup pengembangan.",
      "Menguraikan langkah-langkah proses pengembangan metrik keamanan.",
      "Menjelaskan enam tahap kerangka pengembangan metrik beserta peran validasinya.",
    ],
    topics: [
      "Kenapa perlu metrik: pengukuran keamanan yang selama ini masih serba mendadak dan kualitatif",
      "Ciri metrik yang baik supaya benar-benar berguna, bukan sekadar angka",
      "Kumpulan metrik keamanan untuk tiap fase siklus pengembangan",
      "Tujuh langkah menyusun program metrik yang benar-benar jalan",
      "Kerangka enam tahap, dari conceptualization sampai packaging metrik",
      "Validasi: membuktikan metrik mengukur hal yang memang seharusnya diukur",
    ],
    activity:
      "Merancang satu metrik keamanan baru untuk salah satu fase SDLC lalu mengujinya dengan enam ciri metrik yang baik, dilanjutkan debat kelompok memilih antara metrik ideal dan metrik pragmatis.",
    deliverable:
      "Rancangan dasbor sederhana berisi tiga metrik keamanan pilihan, lengkap dengan ambang batas peringatan dan penjelasan siapa pembacanya.",
    assessment:
      "Kuis pilihan ganda dari materi Subbab 4.3–4.6 mengenai validasi metrik dan alasan pemilihan metrik pragmatis.",
    readingScope: "Bab 4, hal. 73–94",
  },
  {
    number: 5,
    phase: "Metrik & Estimasi",
    title: "Estimasi Keamanan Perangkat Lunak",
    overview:
      "Menaksir tingkat keamanan sejak fase perancangan lewat penilaian risiko, asesmen kerentanan, dan profiling perangkat lunak.",
    objectives: [
      "Menjelaskan konsep estimasi keamanan dan alasannya dilakukan sejak fase perancangan.",
      "Menguraikan tahapan estimasi risiko keamanan mulai dari identifikasi sampai mitigasi.",
      "Menjelaskan kerangka kerja asesmen kerentanan beserta komponen penyusunnya.",
      "Membedakan empat jenis security profiling dan menerapkannya pada kasus sederhana.",
      "Membedakan measures, metrics, dan indicators dalam proses pengukuran keamanan.",
    ],
    topics: [
      "Estimasi keamanan: kenapa penilaian harus dilakukan sebelum rilis, bukan sesudahnya",
      "Estimasi risiko lewat tiga langkah inti: identification, assessment, lalu mitigation",
      "Asesmen kerentanan: kerangka siklus dari gagasan awal sampai pemantauan rutin",
      "Security profiling dari empat sudut: environmental, strategic, technical, dan operational",
      "Operation ability: bukti pengujian dan empat langkah estimasi proyek perangkat lunak",
      "Proses pengukuran: membedakan measures, metrics, dan indicators dalam praktik",
    ],
    activity:
      "Mengisi matriks risiko untuk lima aset sistem informasi kampus, menyusun profil keamanan empat sudut untuk satu aplikasi mobile, dan diskusi kelompok soal kondisi nyata yang membuat estimasi proyek sering meleset.",
    deliverable:
      "Rancangan dasbor dua lapis berisi tiga indikator manajemen beserta metrik teknis penopangnya dan keputusan yang bisa diambil dari tiap indikator.",
    assessment:
      "Kuis pilihan ganda dari materi Subbab 5.2–5.4 mengenai tahapan asesmen kerentanan dan alasan hasilnya tidak bisa disalin antarorganisasi.",
    readingScope: "Bab 5, hal. 95–120",
  },
  {
    number: 6,
    phase: "Membangun Sistem Aman",
    title: "Arsitektur Perangkat Lunak yang Aman",
    overview:
      "Menempatkan kontrol keamanan di titik yang tepat lewat rancangan arsitektur, model keamanan, dan prinsip desain yang sudah teruji.",
    objectives: [
      "Menjelaskan pengertian arsitektur perangkat lunak dan perannya mengendalikan kerumitan.",
      "Menyebutkan atribut kunci arsitektur keamanan perangkat lunak.",
      "Membandingkan berbagai model keamanan beserta karakteristiknya.",
      "Menguraikan tahapan proses arsitektur keamanan dari awal sampai pemantauan.",
      "Menerapkan prinsip desain aman berbasis kesederhanaan, pemisahan, dan pembatasan.",
    ],
    topics: [
      "Arsitektur software: mengendalikan kerumitan rancangan lewat struktur dan prinsip yang jelas",
      "Atribut mutu yang paling berpengaruh saat arsitektur dievaluasi",
      "Arsitektur keamanan berlapis: perangkat keras, model logis, sampai kuantifikasi dampak",
      "Model keamanan: Lattice, State Machine, Noninterference, Bell-LaPadula, dan lainnya",
      "Proses arsitektur, dari architectural risk assessment sampai pemantauan operasional",
      "Praktik terbaik desain aman dari Saltzer & Schroeder dan peneliti lainnya",
    ],
    activity:
      "Menggambar arsitektur salah satu proyek kuliah dan menandai titik pemasangan kontrol keamanan, memilih model keamanan yang cocok untuk sistem rekam medis dan aplikasi kolaborasi, dan debat kelompok soal arsitektur sederhana versus arsitektur lengkap.",
    deliverable:
      "Diagram arsitektur yang sudah ditukar antarkelompok untuk mencari satu titik otorisasi yang bisa dilewati tanpa menyentuh kode, lengkap dengan usulan perbaikan rancangan.",
    assessment:
      "Kuis pilihan ganda dari materi Subbab 6.4–6.6 mengenai model keamanan dan tiga pilar arsitektur keamanan.",
    readingScope: "Bab 6, hal. 121–138",
  },
  {
    number: 7,
    phase: "Membangun Sistem Aman",
    title: "Penjaminan Keamanan Perangkat Lunak",
    overview:
      "Membangun program assurance yang terencana: dari pengenalan masalah, peninjauan, pelatihan, sampai kerangka jaminan keamanan siber.",
    objectives: [
      "Menjelaskan pengertian software security assurance beserta cakupan kegiatannya.",
      "Menyebutkan tujuan dan tanggung jawab dalam program penjaminan keamanan.",
      "Menguraikan lima tahap pembangunan program security assurance.",
      "Menjelaskan komponen kerangka jaminan keamanan informasi.",
      "Menjelaskan struktur kerangka jaminan keamanan siber yang menyeluruh.",
    ],
    topics: [
      "Apa itu assurance: rangkaian kegiatan terencana untuk memastikan keamanan perangkat lunak",
      "Enam sasaran program penjaminan dan siapa yang memikul tanggung jawabnya",
      "Membangun program assurance lewat lima tahap: recognition, review, categorization, estimation, dan pelatihan",
      "Kerangka jaminan keamanan informasi: enam komponen dari risk management sampai performance management",
      "Program pelatihan: tiga jenis pelatihan yang wajib ada di organisasi pengembang software",
      "Cybersecurity assurance framework beserta empat pilarnya",
    ],
    activity:
      "Menyusun rencana program assurance lima tahap untuk perusahaan rintisan fiktif, membandingkan kerangka ISO 27001, NIST SP 800-53, COBIT, dan PCI DSS, serta simulasi menanggapi skenario kebocoran data sistem kampus.",
    deliverable:
      "Rancangan tiga silabus pelatihan keamanan sesuai tiga sasaran assurance, lengkap dengan topik utama dan cara mengukur keberhasilannya.",
    assessment:
      "Kuis pilihan ganda dari materi Subbab 7.2–7.4 mengenai tanggung jawab assurance dan komponen incident response.",
    readingScope: "Bab 7, hal. 139–158",
  },
  {
    number: 8,
    phase: "Membangun Sistem Aman",
    title: "Proses Pengembangan Perangkat Lunak yang Aman",
    overview:
      "Menyisipkan keamanan ke setiap fase SDLC, dari kebutuhan sampai pemeliharaan, dengan rujukan Microsoft SDL dan OWASP SAMM.",
    objectives: [
      "Menjelaskan pengertian secure development dan alasan keamanan tidak bisa ditambahkan belakangan.",
      "Menguraikan tahapan Microsoft Secure Development Life Cycle.",
      "Menjelaskan struktur OWASP Software Assurance Maturity Model.",
      "Menyebutkan langkah pengamanan pada keenam fase siklus hidup pengembangan.",
      "Memilih tindakan yang tepat untuk tiap langkah berdasarkan tabel aksi dalam buku acuan.",
    ],
    topics: [
      "Secure development: kenapa keamanan harus jadi bagian sistem, bukan tempelan di akhir",
      "Microsoft SDL: tujuh langkah baku yang dibuka ke publik sejak 2008",
      "OWASP SAMM: model kematangan sumber terbuka dengan tiga capaian di tiap langkah",
      "Kerangka terpadu: enam fase pengamanan yang menempel pada siklus hidup pengembangan",
      "Langkah pengamanan fase per fase, dari kebutuhan, desain, pengodean, pengujian, penyebaran, sampai pemeliharaan",
      "Tabel aksi: daftar tindakan konkret pada tiap langkah pengembangan",
    ],
    activity:
      "Memetakan aktivitas proyek pemrograman sendiri ke enam fase secure development, membandingkan Microsoft SDL dan OWASP SAMM untuk tim kecil maupun besar, dan simulasi code review memakai langkah tinjauan kode dari buku acuan.",
    deliverable:
      "Lima kebutuhan keamanan yang ditulis ulang supaya punya kriteria lulus yang jelas, masing-masing dikaitkan dengan satu ancaman dan satu kasus uji verifikasi.",
    assessment:
      "Kuis pilihan ganda dari materi Subbab 8.2–8.5 mengenai fase SDLC dan alasan keamanan sulit ditambahkan di tahap akhir.",
    readingScope: "Bab 8, hal. 159–178",
  },
  {
    number: 9,
    phase: "Pengujian Keamanan",
    title: "Pengujian Keamanan Perangkat Lunak",
    overview:
      "Menguji sistem dengan cara pandang penyerang: dari penyusunan strategi uji sampai pelaporan hasil dan pemilihan perkakasnya.",
    objectives: [
      "Membedakan pengujian perangkat lunak secara umum dengan pengujian keamanan.",
      "Menjelaskan tujuan dan cakupan proses pengujian keamanan perangkat lunak.",
      "Menguraikan tujuh tahap pendekatan terpadu pengujian keamanan.",
      "Merancang kasus uji keamanan dengan empat sudut pandang yang berbeda.",
      "Mengenali jenis-jenis perkakas pengujian keamanan beserta kegunaannya.",
    ],
    topics: [
      "Software testing: pengertian dasar dan pembagian fungsional serta non-fungsional",
      "Security testing: kenapa cacat keamanan tergolong kelas cacat paling sulit ditangani",
      "Proses pengujian keamanan yang bekerja dalam dua lapis: kepatuhan dan sisi teknis",
      "Pendekatan terpadu tujuh tahap, dari strategi uji sampai laporan penutupan",
      "Merancang kasus uji dari empat sudut: positif, negatif, skenario nyata, dan kondisi batas",
      "Perkakas pengujian: jenis alat bantu untuk memindai dan menemukan kerentanan",
    ],
    activity:
      "Menyusun rencana uji keamanan untuk fitur login sederhana, merancang kasus uji dari empat sudut pandang, dan diskusi kelompok soal batas kemampuan perkakas pengujian otomatis dibanding analisis manusia.",
    deliverable:
      "Delapan kasus uji terurut untuk satu modul pilihan lengkap dengan alasan urutan eksekusi dan cacat yang tercakup di tiap kasus, disimpan untuk dipakai kembali pada Pertemuan 10.",
    assessment:
      "Kuis pilihan ganda dari materi Subbab 9.5–9.6 mengenai kelas cacat keamanan dan tahap pemilihan perkakas pengujian.",
    readingScope: "Bab 9, hal. 179–202",
  },
  {
    number: 10,
    phase: "Pengujian Keamanan",
    title: "Studi Kasus Penerapan Pengujian Keamanan",
    overview:
      "Mengoptimalkan urutan kasus uji pada aplikasi dompet pembayaran mobile memakai pendekatan Ant Colony Optimization.",
    objectives: [
      "Menjelaskan tujuan dan perencanaan pengujian keamanan pada kasus yang nyata.",
      "Menguraikan tujuh tahap kerangka optimasi kasus uji keamanan.",
      "Menjelaskan struktur modul aplikasi dompet pembayaran mobile sebagai objek uji.",
      "Menerangkan langkah kerja algoritma berbasis Ant Colony Optimization.",
      "Membaca hasil perbandingan teknik pengurutan memakai metrik APFD.",
    ],
    topics: [
      "Perencanaan pengujian: menemukan cacat keamanan sebelum sistem sampai ke pengguna akhir",
      "Kerangka optimasi tujuh tahap, dari spesifikasi rencana uji sampai tinjauan dan revisi",
      "Studi kasus wallet: tujuh modul aplikasi dompet pembayaran sebagai objek pengujian",
      "Algoritma Ant Colony Optimization: sepuluh langkah pengurutan kasus uji berbasis koloni semut",
      "Hasil dan perbandingan lima teknik pengurutan memakai metrik APFD",
      "Pengujian otomatis: peran alat otomatis dan dampaknya bagi kepercayaan pengguna",
    ],
    activity:
      "Mengurutkan lima kasus uji fiktif secara manual lalu membandingkannya dengan urutan acak, menghitung APFD sederhana dari lima kasus uji dan lima cacat, dan membedah risiko keamanan pada salah satu dari tujuh modul aplikasi wallet.",
    deliverable:
      "Kasus uji dari Pertemuan 9 yang dipetakan cakupan cacatnya lalu diurutkan ulang secara efisien, lengkap dengan satu paragraf alasan urutan tersebut.",
    assessment:
      "Kuis pilihan ganda dari materi Subbab 10.5–10.7 mengenai dua besaran utama algoritma pengurutan dan objek studi kasus pengujian.",
    readingScope: "Bab 10, hal. 203–222",
  },
  {
    number: 11,
    phase: "Penerapan & Tata Kelola",
    title: "Studi Kasus Penerapan Keamanan",
    overview:
      "Mengukur kerentanan pada desain berorientasi objek lewat metrik terukur, lalu memvalidasinya pada perangkat lunak ATM.",
    objectives: [
      "Menjelaskan kaitan antara kompleksitas rancangan dengan atribut keamanan perangkat lunak.",
      "Menguraikan cara kerja kerangka deteksi dan analisis kerentanan pada fase desain.",
      "Menjelaskan definisi dan makna metrik AVR, CIVPF, VCC, dan VA.",
      "Membaca hasil perhitungan metrik pada studi kasus perangkat lunak ATM.",
      "Menjelaskan konsep analyzability dan perannya dalam pemeliharaan produk bermutu.",
    ],
    topics: [
      "Kompleksitas dan keamanan: hubungan kerumitan rancangan dengan tingkat keamanan produk",
      "Kerangka deteksi: mendeteksi dan menganalisis kerentanan pada fase desain secara berulang",
      "Metrik kerentanan AVR, CIVPF, VCC, dan VA sebagai alat ukur rancangan berorientasi objek",
      "Studi kasus ATM: menerapkan metrik pada hierarki kelas perangkat lunak mesin ATM",
      "Perspektif CIA lewat kerangka SQFC dengan lima fase untuk mengkuantifikasi keamanan",
      "Analyzability: dekomposisi rancangan supaya cacat lebih mudah didiagnosis",
    ],
    activity:
      "Menghitung metrik AVR pada diagram kelas proyek sendiri, membaca perubahan nilai CIVPF, VCC, dan VA pada tabel studi kasus, dan memetakan jalur penularan kerentanan lewat pewarisan serta kopling pada satu modul proyek.",
    deliverable:
      "Diagram kelas satu modul dengan jalur penularan kerentanan yang ditandai, disertai dua usulan perubahan rancangan untuk menekan penyebarannya.",
    assessment:
      "Kuis pilihan ganda dari materi Subbab 11.4–11.5 mengenai kerangka SQFC dan alasan nilai AVR tidak berubah pada studi kasus.",
    readingScope: "Bab 11, hal. 223–264",
  },
  {
    number: 12,
    phase: "Penerapan & Tata Kelola",
    title: "Pengetahuan, Manajemen, dan Tata Kelola Keamanan",
    overview:
      "Mengelola pengetahuan keamanan, menata kelola organisasi, dan melihat bagaimana negara menerapkannya lewat program e-governance.",
    objectives: [
      "Menjelaskan konsep secure knowledge management beserta tiga fasenya.",
      "Menguraikan pengertian security governance dan ciri tata kelola yang efektif.",
      "Menjelaskan kerangka ESSF dan komponen penyusunnya.",
      "Menyebutkan perhatian utama dalam pengelolaan proyek yang aman.",
      "Membedakan pengukuran proses dan pengukuran produk dalam keamanan software.",
      "Menjelaskan penerapan tata kelola keamanan pada program pemerintahan digital.",
    ],
    topics: [
      "Secure knowledge management: tiga fase KMS dan cara mengamankan gudang aset intelektual",
      "Security governance: definisi ISACA dan sebelas ciri tata kelola keamanan yang efektif",
      "ESSF: kerangka yang menyelaraskan SDM, pengetahuan, teknologi, dan aktivitas",
      "Secure project management: lima perhatian utama dalam mengelola proyek yang aman",
      "Melindungi informasi lewat empat sudut: audit, ketahanan operasional, hukum, dan rekayasa",
      "Studi kasus negara: NeGP dan Digital India sebagai contoh penerapan tata kelola skala nasional",
    ],
    activity:
      "Menilai tata kelola keamanan satu organisasi memakai tabel acuan buku, menyusun alur pengetahuan keamanan tim pengembang dan memetakannya ke tiga fase KMS, dan studi kasus membandingkan tantangan keamanan program pemerintahan digital Indonesia dengan NeGP serta Digital India.",
    deliverable:
      "Peta peran dan tanggung jawab tim berisi enam orang memakai lima unsur ESSF, lengkap dengan rencana komunikasi singkat.",
    assessment:
      "Kuis pilihan ganda dari materi Subbab 12.3–12.6 mengenai fokus tahap SDLC dan kewenangan menangani risiko rendah.",
    readingScope: "Bab 12, hal. 265–292",
  },
  {
    number: 13,
    phase: "Riset & Arah Masa Depan",
    title: "Tren Riset Estimasi Keamanan",
    overview:
      "Melihat ke depan: pendekatan estimasi multidimensi, delapan tren keamanan siber, dan peluang penelitian yang masih terbuka lebar.",
    objectives: [
      "Menjelaskan empat pendekatan estimasi keamanan perangkat lunak beserta karakteristiknya.",
      "Menguraikan arah riset terkini dalam estimasi keamanan software.",
      "Menyebutkan dan menjelaskan delapan tren keamanan siber yang sedang berkembang.",
      "Menjelaskan prospek pengembangan keamanan perangkat lunak di masa depan.",
      "Mengidentifikasi peluang penelitian yang masih terbuka di bidang keamanan software.",
    ],
    topics: [
      "Pendekatan multidimensi: empat keluarga metode estimasi beserta kekuatan masing-masing",
      "Arah riset estimasi terkini: AHP-Fuzzy, Bayesian prioritization, dan Fuzzy ANP-TOPSIS",
      "Delapan tren keamanan siber, dari cyber-security mesh sampai privacy-enhancing computation",
      "Kerja jarak jauh: bagaimana pola kerja hibrida mengubah permukaan serangan organisasi",
      "Prospek ke depan: prosedur pengembangan, kampanye kesadaran, dan pelatihan berjenjang",
      "Peluang penelitian: celah riset yang bisa digarap untuk tugas akhir",
    ],
    activity:
      "Menelusuri publikasi terbaru untuk satu dari delapan tren keamanan siber dan merumuskan pertanyaan penelitian yang belum terjawab, membandingkan hasil estimasi algorithmic dan non-algorithmic pada satu proyek, serta menyusun peta konsep yang menghubungkan tiga belas pertemuan satu semester.",
    deliverable:
      "Rancangan kampanye kesadaran keamanan untuk mahasiswa ITERA lengkap dengan media dan cara mengukur keberhasilannya, sebagai penutup rangkaian materi berbasis buku acuan.",
    assessment:
      "Kuis pilihan ganda dari materi Subbab 13.2–13.4 mengenai tren keamanan siber dan metode estimasi non-algorithmic.",
    readingScope: "Bab 13, hal. 293–305",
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
