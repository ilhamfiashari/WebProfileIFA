import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 3_600_000);
}

async function seedKanban() {
  const reset = process.argv.includes('--reset');

  if (reset) {
    await prisma.thesisKanbanActivity.deleteMany();
    await prisma.thesisKanbanAttachment.deleteMany();
    await prisma.thesisKanbanComment.deleteMany();
    await prisma.thesisKanbanChecklistItem.deleteMany();
    await prisma.thesisKanbanCard.deleteMany();
    await prisma.thesisKanbanTeamMember.deleteMany();
    console.log('Cleared existing kanban data.');
  }

  const students = await prisma.thesisStudent.findMany({
    orderBy: [{ createdAt: 'asc' }],
    include: {
      documents: { orderBy: { createdAt: 'desc' }, take: 5 },
      kanbanCards: { select: { id: true } },
    },
  });

  if (students.length === 0) {
    console.log('No ThesisStudent records found in database. Skipping seed.');
    return;
  }

  const capstoneStudents = students.filter((s) =>
    (s.scheme ?? '').toLowerCase().includes('capstone'),
  );
  const edi =
    capstoneStudents.find((s) => s.email === 'edi.mulyadi3432@gmail.com') ??
    capstoneStudents[0] ??
    students[0];
  const ilham =
    capstoneStudents.find(
      (s) => s.id !== edi.id && s.email === 'ilhamfirman23@gmail.com',
    ) ?? capstoneStudents.find((s) => s.id !== edi.id);

  // 1. Invite Capstone teammate (Ilham -> Edi's Capstone Board)
  if (edi && ilham && ilham.email) {
    await prisma.thesisKanbanTeamMember.upsert({
      where: {
        boardOwnerId_email: {
          boardOwnerId: edi.id,
          email: ilham.email.toLowerCase(),
        },
      },
      update: {
        memberStudentId: ilham.id,
        name: ilham.name || ilham.nim,
        nim: ilham.nim,
      },
      create: {
        boardOwnerId: edi.id,
        memberStudentId: ilham.id,
        email: ilham.email.toLowerCase(),
        name: ilham.name || ilham.nim,
        nim: ilham.nim,
        role: 'member',
        invitedByName: edi.name || edi.nim,
      },
    });
    console.log(
      `Linked Capstone team: ${ilham.name} invited to ${edi.name}'s board.`,
    );
  }

  // 2. Seed rich Capstone Board for primary Capstone student (Edi)
  if (edi && edi.kanbanCards.length === 0) {
    const ediAssignee = {
      email: (edi.email || `${edi.nim}@student.local`).toLowerCase(),
      name: edi.name || edi.nim,
      nim: edi.nim,
    };
    const ilhamAssignee = ilham
      ? {
          email: (ilham.email || `${ilham.nim}@student.local`).toLowerCase(),
          name: ilham.name || ilham.nim,
          nim: ilham.nim,
        }
      : null;

    const existingDoc1 = edi.documents[0];
    const existingDoc2 = edi.documents[1];

    const ediCards = [
      {
        column: 'backlog',
        position: 0,
        title: 'Pengujian Beban & Latensi MQTT Edge Gateway',
        description:
          'Uji performa broker MQTT dengan 50 perangkat sensor simulasi selama 30 menit, catat latensi rata-rata dan penggunaan RAM Raspberry Pi.',
        priority: 'medium',
        category: 'Pengujian',
        labels: [
          { text: 'Pengujian', color: 'amber' },
          { text: 'IoT/Edge', color: 'cyan' },
        ],
        assignees: ilhamAssignee ? [ediAssignee, ilhamAssignee] : [ediAssignee],
        dueDate: daysFromNow(7),
        createdByRole: 'student',
        checklists: [
          { title: 'Siapkan skrip stress-test 50 client MQTT', done: false },
          { title: 'Rekam metrik CPU, RAM, dan p95 latency', done: false },
          { title: 'Susun grafik perbandingan ke Bab IV', done: false },
        ],
        attachments: [
          {
            sourceType: 'link',
            sourceId: null,
            title: 'Repositori Benchmark Script (GitHub)',
            url: 'https://github.com/ilhamfiashari/WebProfileIFA',
            category: 'Tautan Dokumen',
            addedByRole: 'student',
            addedByName: ediAssignee.name,
          },
        ],
        comments: [],
      },
      {
        column: 'backlog',
        position: 1,
        title: 'Susun Slide Presentasi & Video Demo Sidang Capstone',
        description:
          'Buat deck presentasi 15 menit mencakup latar belakang masalah, arsitektur sistem, hasil pengujian, serta demo live perangkat.',
        priority: 'low',
        category: 'Bab IV-V',
        labels: [{ text: 'Penulisan', color: 'blue' }],
        assignees: [ediAssignee],
        dueDate: daysFromNow(14),
        createdByRole: 'student',
        checklists: [
          { title: 'Template slide resmi Prodi Informatika', done: true },
          { title: 'Rekam video backup demo alat', done: false },
        ],
        attachments: [],
        comments: [],
      },
      {
        column: 'in_progress',
        position: 0,
        title: 'Integrasi Dashboard Realtime WebSocket & Grafik Sensor',
        description:
          'Menghubungkan stream data suhu & kelembaban dari broker Edge ke halaman monitoring Next.js lengkap dengan peringatan anomali otomatis.',
        priority: 'high',
        category: 'Implementasi',
        labels: [
          { text: 'Coding', color: 'emerald' },
          { text: 'UI/UX', color: 'violet' },
        ],
        assignees: ilhamAssignee ? [ilhamAssignee, ediAssignee] : [ediAssignee],
        dueDate: daysFromNow(3),
        createdByRole: 'student',
        checklists: [
          { title: 'Endpoint SSE/WebSocket dari backend NestJS', done: true },
          { title: 'Komponen grafik realtime 24 jam terakhir', done: true },
          { title: 'Notifikasi alert ketika suhu melewati ambang batas', done: false },
          { title: 'Uji tampilan responsif di mobile', done: false },
        ],
        attachments: [
          {
            sourceType: 'link',
            sourceId: null,
            title: 'Mockup Dashboard Monitoring (Figma)',
            url: 'https://www.figma.com',
            category: 'Tautan Dokumen',
            addedByRole: 'student',
            addedByName: ilhamAssignee?.name ?? ediAssignee.name,
          },
        ],
        comments: [
          {
            authorRole: 'student',
            authorName: ilhamAssignee?.name ?? ediAssignee.name,
            body: 'Stream WebSocket sudah stabil di lokal, tinggal merapikan state reconnect dan notifikasi alert.',
          },
        ],
      },
      {
        column: 'in_progress',
        position: 1,
        title: 'Lengkapi Tabel Perbandingan Penelitian Terdahulu (Bab II)',
        description:
          'Tambahkan minimal 5 jurnal IEEE/Scopus tahun 2022–2025 yang membahas arsitektur Edge-Cloud IoT beserta celah risetnya.',
        priority: 'medium',
        category: 'Bab II',
        labels: [
          { text: 'Penulisan', color: 'blue' },
          { text: 'Riset', color: 'cyan' },
        ],
        assignees: [ediAssignee],
        dueDate: daysFromNow(2),
        createdByRole: 'admin',
        checklists: [
          { title: 'Kumpulkan 5 paper IEEE terbaru', done: true },
          { title: 'Isi matriks perbandingan metode & akurasi', done: false },
        ],
        attachments: existingDoc2
          ? [
              {
                sourceType: 'thesis_document',
                sourceId: existingDoc2.id,
                title: existingDoc2.title || existingDoc2.category,
                url: existingDoc2.driveLink,
                category: existingDoc2.category,
                addedByRole: 'student',
                addedByName: ediAssignee.name,
              },
            ]
          : [],
        comments: [
          {
            authorRole: 'admin',
            authorName: 'Ilham Firman Ashari',
            body: 'Pastikan setiap baris tabel mencantumkan tahun terbit, metode inti, metrik evaluasi, dan keterbatasannya agar gap penelitian terlihat jelas.',
          },
        ],
      },
      {
        column: 'review',
        position: 0,
        title: 'Finalisasi Dokumen Bab I & Rumusan Masalah Capstone',
        description:
          'Draft lengkap Bab I mencakup latar belakang, identifikasi masalah, batasan sistem, dan kontribusi masing-masing anggota tim Capstone.',
        priority: 'high',
        category: 'Bab I',
        labels: [{ text: 'Penulisan', color: 'blue' }],
        assignees: ilhamAssignee ? [ediAssignee, ilhamAssignee] : [ediAssignee],
        dueDate: daysFromNow(1),
        createdByRole: 'student',
        checklists: [
          { title: 'Revisi latar belakang sesuai masukan bimbingan #2', done: true },
          { title: 'Tambahkan tabel pembagian peran tim Capstone', done: true },
          { title: 'Cek tata tulis & sitasi IEEE', done: true },
        ],
        attachments: existingDoc1
          ? [
              {
                sourceType: 'thesis_document',
                sourceId: existingDoc1.id,
                title: existingDoc1.title || existingDoc1.category,
                url: existingDoc1.driveLink,
                category: existingDoc1.category,
                addedByRole: 'student',
                addedByName: ediAssignee.name,
              },
            ]
          : [],
        comments: [
          {
            authorRole: 'student',
            authorName: ediAssignee.name,
            body: 'Halo Pak, draft Bab I sudah kami perbarui dan lampirkan dokumen dari Riwayat Dokumen. Mohon berkenan untuk direview.',
          },
        ],
      },
      {
        column: 'revision',
        position: 0,
        title: 'Perbaikan Diagram Arsitektur Sistem & Keamanan API (Bab III)',
        description:
          'Dosen meminta penambahan lapisan autentikasi token JWT, rate-limiting pada gateway, dan alur enkripsi TLS antara sensor dan server.',
        priority: 'urgent',
        category: 'Bab III',
        labels: [
          { text: 'Revisi', color: 'rose' },
          { text: 'IoT/Edge', color: 'cyan' },
        ],
        assignees: ilhamAssignee ? [ilhamAssignee] : [ediAssignee],
        dueDate: daysFromNow(-1),
        createdByRole: 'student',
        checklists: [
          { title: 'Perbarui diagram blok dengan TLS/mTLS', done: true },
          { title: 'Tambahkan sequence diagram autentikasi perangkat', done: false },
        ],
        attachments: [],
        comments: [
          {
            authorRole: 'admin',
            authorName: 'Ilham Firman Ashari',
            body: 'Diagram blok sudah rapi, namun jalur autentikasi perangkat IoT belum digambarkan. Mohon lengkapi sequence diagram lalu pindahkan kembali ke Siap Review.',
          },
        ],
      },
      {
        column: 'done',
        position: 0,
        title: 'Setup Monorepo, Skema Database Prisma & CI Workflow',
        description:
          'Inisialisasi repositori tim Capstone, struktur folder backend/frontend, migrasi awal SQLite/PostgreSQL, dan linting otomatis.',
        priority: 'medium',
        category: 'Implementasi',
        labels: [{ text: 'Coding', color: 'emerald' }],
        assignees: ilhamAssignee ? [ediAssignee, ilhamAssignee] : [ediAssignee],
        dueDate: daysFromNow(-5),
        createdByRole: 'student',
        checklists: [
          { title: 'Setup Next.js + Tailwind + ESLint', done: true },
          { title: 'Setup NestJS + Prisma schema awal', done: true },
          { title: 'Verifikasi build lokal berjalan tanpa error', done: true },
        ],
        attachments: [],
        comments: [
          {
            authorRole: 'admin',
            authorName: 'Ilham Firman Ashari',
            body: 'Struktur proyek sangat rapi. Lanjutkan ke modul integrasi sensor.',
          },
        ],
      },
    ];

    for (const c of ediCards) {
      const created = await prisma.thesisKanbanCard.create({
        data: {
          thesisStudentId: edi.id,
          column: c.column,
          position: c.position,
          title: c.title,
          description: c.description,
          priority: c.priority,
          category: c.category,
          labels: JSON.stringify(c.labels),
          assignees: JSON.stringify(c.assignees),
          dueDate: c.dueDate,
          createdByRole: c.createdByRole,
          checklists: {
            create: c.checklists.map((item, idx) => ({
              title: item.title,
              done: item.done,
              position: idx,
            })),
          },
          attachments: {
            create: c.attachments,
          },
          comments: {
            create: c.comments,
          },
        },
      });

      await prisma.thesisKanbanActivity.create({
        data: {
          thesisStudentId: edi.id,
          cardId: created.id,
          actorRole: c.createdByRole === 'admin' ? 'admin' : 'student',
          actorName:
            c.createdByRole === 'admin'
              ? 'Ilham Firman Ashari'
              : c.assignees[0]?.name || ediAssignee.name,
          action: c.column === 'review' ? 'card_moved' : 'card_created',
          cardTitle: created.title,
          fromColumn: c.column === 'review' ? 'in_progress' : null,
          toColumn: c.column,
          detail:
            c.column === 'review'
              ? `Memindahkan "${created.title}" dari Sedang Dikerjakan ke Siap Review Dosen`
              : `Menambahkan kartu "${created.title}"`,
          createdAt: c.column === 'review' ? hoursAgo(1) : hoursAgo(4),
        },
      });
    }

    console.log(`Seeded ${ediCards.length} Capstone cards for ${edi.name}.`);
  }

  // 3. Seed cards for Ilham's own Capstone board (if distinct and empty)
  if (ilham && ilham.kanbanCards.length === 0) {
    const ilhamAssignee = {
      email: (ilham.email || `${ilham.nim}@student.local`).toLowerCase(),
      name: ilham.name || ilham.nim,
      nim: ilham.nim,
    };

    const ilhamCards = [
      {
        column: 'in_progress',
        position: 0,
        title: 'Implementasi Modul Firmware ESP32 & Pembacaan Sensor DHT22',
        description:
          'Menulis kode firmware C++/Arduino untuk mengirim payload JSON berkala setiap 5 detik melalui protokol MQTT TLS.',
        priority: 'high',
        category: 'Implementasi',
        labels: [
          { text: 'Coding', color: 'emerald' },
          { text: 'IoT/Edge', color: 'cyan' },
        ],
        dueDate: daysFromNow(4),
      },
      {
        column: 'review',
        position: 0,
        title: 'Draft Bab III Metodologi & Desain Perangkat Keras',
        description:
          'Skematik rangkaian sensor, bill of materials, dan alur komunikasi firmware sudah dirampungkan untuk review dosen.',
        priority: 'medium',
        category: 'Bab III',
        labels: [{ text: 'Penulisan', color: 'blue' }],
        dueDate: daysFromNow(2),
      },
      {
        column: 'done',
        position: 0,
        title: 'Kalibrasi Sensor & Validasi Akurasi Pembacaan Awal',
        description:
          'Membandingkan hasil pembacaan sensor dengan termometer standar pada 10 titik uji.',
        priority: 'medium',
        category: 'Pengujian',
        labels: [{ text: 'Pengujian', color: 'amber' }],
        dueDate: daysFromNow(-3),
      },
    ];

    for (const c of ilhamCards) {
      const created = await prisma.thesisKanbanCard.create({
        data: {
          thesisStudentId: ilham.id,
          column: c.column,
          position: c.position,
          title: c.title,
          description: c.description,
          priority: c.priority,
          category: c.category,
          labels: JSON.stringify(c.labels),
          assignees: JSON.stringify([ilhamAssignee]),
          dueDate: c.dueDate,
          createdByRole: 'student',
        },
      });
      await prisma.thesisKanbanActivity.create({
        data: {
          thesisStudentId: ilham.id,
          cardId: created.id,
          actorRole: 'student',
          actorName: ilhamAssignee.name,
          action: 'card_created',
          cardTitle: created.title,
          toColumn: c.column,
          detail: `Menambahkan kartu "${created.title}"`,
          createdAt: hoursAgo(2),
        },
      });
    }
    console.log(`Seeded ${ilhamCards.length} cards for ${ilham.name}.`);
  }

  // 4. Seed sample cards for 3 Reguler students so Admin/Dosen Monitor looks rich!
  const regulerTargets = students
    .filter((s) => s.id !== edi?.id && s.id !== ilham?.id && s.kanbanCards.length === 0)
    .slice(0, 3);

  const regulerTemplates = [
    [
      {
        column: 'review',
        title: 'Pengajuan Draft Bab I–II Steganografi LSB pada Citra Medis',
        description:
          'Sudah dilengkapi 12 referensi jurnal terbaru dan analisis PSNR/SSIM awal.',
        priority: 'high',
        category: 'Bab II',
        labels: [{ text: 'Penulisan', color: 'blue' }],
        dueDate: daysFromNow(1),
      },
      {
        column: 'in_progress',
        title: 'Implementasi Ekstraksi Bit Adaptif dengan Python OpenCV',
        description: 'Sedang melakukan optimasi waktu eksekusi pada citra 1024x1024.',
        priority: 'medium',
        category: 'Implementasi',
        labels: [{ text: 'Coding', color: 'emerald' }],
        dueDate: daysFromNow(5),
      },
      {
        column: 'done',
        title: 'Pengumpulan Dataset Citra Uji Standar (50 Sampel)',
        description: 'Dataset dikelompokkan berdasarkan resolusi dan kanal warna.',
        priority: 'low',
        category: 'Pengujian',
        labels: [{ text: 'Riset', color: 'cyan' }],
        dueDate: daysFromNow(-4),
      },
    ],
    [
      {
        column: 'revision',
        title: 'Revisi Metodologi Evaluasi Deteksi Anomali Lalu Lintas SDN',
        description: 'Perlu menambahkan skenario serangan DDoS berbasis Mininet.',
        priority: 'urgent',
        category: 'Bab III',
        labels: [{ text: 'Revisi', color: 'rose' }],
        dueDate: daysFromNow(-2),
      },
      {
        column: 'in_progress',
        title: 'Simulasi Topologi OpenFlow 4 Switch pada Controller Ryu',
        description: 'Menulis aturan flow table otomatis saat trafik melebihi threshold.',
        priority: 'high',
        category: 'Implementasi',
        labels: [{ text: 'Coding', color: 'emerald' }],
        dueDate: daysFromNow(3),
      },
    ],
    [
      {
        column: 'backlog',
        title: 'Persiapan Administrasi & Cek Plagiarisme Seminar Proposal',
        description: 'Melengkapi logbook bimbingan dan surat persetujuan dosen.',
        priority: 'medium',
        category: 'Administrasi',
        labels: [{ text: 'Penulisan', color: 'blue' }],
        dueDate: daysFromNow(6),
      },
      {
        column: 'review',
        title: 'Review Hasil Pengujian Performa API & Keamanan OWASP',
        description: 'Laporan hasil uji beban dan checklist OWASP Top 10 siap dicek.',
        priority: 'high',
        category: 'Pengujian',
        labels: [{ text: 'Pengujian', color: 'amber' }],
        dueDate: daysFromNow(2),
      },
    ],
  ];

  for (let i = 0; i < regulerTargets.length; i++) {
    const stu = regulerTargets[i];
    const tpl = regulerTemplates[i] ?? [];
    for (let j = 0; j < tpl.length; j++) {
      const c = tpl[j];
      const created = await prisma.thesisKanbanCard.create({
        data: {
          thesisStudentId: stu.id,
          column: c.column,
          position: j,
          title: c.title,
          description: c.description,
          priority: c.priority,
          category: c.category,
          labels: JSON.stringify(c.labels),
          assignees: JSON.stringify([
            {
              email: (stu.email || `${stu.nim}@student.local`).toLowerCase(),
              name: stu.name || stu.nim,
              nim: stu.nim,
            },
          ]),
          dueDate: c.dueDate,
          createdByRole: 'student',
        },
      });
      await prisma.thesisKanbanActivity.create({
        data: {
          thesisStudentId: stu.id,
          cardId: created.id,
          actorRole: 'student',
          actorName: stu.name || stu.nim,
          action: c.column === 'review' ? 'card_moved' : 'card_created',
          cardTitle: created.title,
          fromColumn: c.column === 'review' ? 'in_progress' : null,
          toColumn: c.column,
          detail:
            c.column === 'review'
              ? `Memindahkan "${created.title}" dari Sedang Dikerjakan ke Siap Review Dosen`
              : `Menambahkan kartu "${created.title}"`,
          createdAt: hoursAgo(i + 1),
        },
      });
    }
    console.log(`Seeded ${tpl.length} cards for ${stu.name}.`);
  }

  console.log('Kanban seed completed successfully!');
}

seedKanban()
  .catch((err) => {
    console.error('Kanban seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
