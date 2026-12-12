import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const SAMPLE_STUDENT = {
  nim: '122128123',
  name: 'Edi Mulyadi',
  email: 'edi.mulyadi3432@gmail.com',
  thesisTitle: 'Steganografi',
  scheme: 'Reguler',
  status: 'Berjalan',
} as const;

const SAMPLE_SESSIONS = [
  {
    daysAgo: 28,
    category: 'Bab I - Pendahuluan',
    docTitle: 'Draft Bab I Pendahuluan',
    notes:
      'Diskusi latar belakang masalah, rumusan masalah, dan batasan penelitian steganografi.',
    status: 'Disetujui',
    dosenNotes:
      'Lanjutkan ke studi literatur dan perbandingan metode pada Bab II.',
    driveLink: 'https://drive.google.com/drive/folders/sample-bimbingan-1',
  },
  {
    daysAgo: 21,
    category: 'Bab II - Tinjauan Pustaka',
    docTitle: 'Draft Bab II Tinjauan Pustaka',
    notes:
      'Review referensi jurnal coverless dan LSB steganography beserta matriks evaluasi PSNR/SSIM.',
    status: 'Disetujui',
    dosenNotes:
      'Referensi sudah baik, perjelas perbedaan metode baseline dan usulan.',
    driveLink: 'https://drive.google.com/drive/folders/sample-bimbingan-2',
  },
  {
    daysAgo: 14,
    category: 'Bab III - Metodologi',
    docTitle: 'Draft Bab III Metodologi',
    notes:
      'Perancangan alur penyisipan dan ekstraksi pesan serta skenario pengujian ketahanan citra.',
    status: 'Perlu Revisi',
    dosenNotes: 'Tambahkan diagram blok proses embedding dan ekstraksi.',
    driveLink: 'https://drive.google.com/drive/folders/sample-bimbingan-3',
  },
  {
    daysAgo: 7,
    category: 'Bab III - Metodologi',
    docTitle: 'Revisi Bab III Metodologi',
    notes: 'Revisi diagram blok arsitektur dan penentuan dataset uji standar.',
    status: 'Menunggu',
    dosenNotes: null,
    driveLink: 'https://drive.google.com/drive/folders/sample-bimbingan-4',
  },
] as const;

function utcDateDaysAgo(daysAgo: number): Date {
  const now = new Date();
  return new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - daysAgo,
    ),
  );
}

/**
 * Seeds sample bimbingan data for local development (at least 4 sessions).
 * Refuses to run when NODE_ENV === 'production' unless force is true.
 */
export async function seedLocalBimbingan(
  prisma: PrismaClient,
  options: { force?: boolean } = {},
): Promise<void> {
  if (process.env.NODE_ENV === 'production' && !options.force) {
    console.log('Skipping local bimbingan seeder in production mode.');
    return;
  }

  let student = await prisma.thesisStudent.findFirst({
    where: {
      OR: [{ email: SAMPLE_STUDENT.email }, { nim: SAMPLE_STUDENT.nim }],
    },
  });

  if (!student) {
    student = await prisma.thesisStudent.create({
      data: { ...SAMPLE_STUDENT },
    });
    console.log(
      `Seeded sample ThesisStudent: ${student.name} (${student.nim}).`,
    );
  }

  const existingCount = await prisma.thesisProgress.count({
    where: { thesisStudentId: student.id, cancelledAt: null },
  });
  if (existingCount >= SAMPLE_SESSIONS.length) {
    console.log(
      `ThesisStudent "${student.name}" already has ${existingCount} bimbingan session(s) (>= ${SAMPLE_SESSIONS.length}). Skipping.`,
    );
    return;
  }

  let activity = await prisma.scheduleActivity.findFirst({
    where: { category: 'Bimbingan', isManual: false, published: true },
    orderBy: { createdAt: 'asc' },
  });
  if (!activity) {
    activity = await prisma.scheduleActivity.create({
      data: {
        id: 'seed-bimbingan-slot',
        title: 'Bimbingan Mahasiswa',
        category: 'Bimbingan',
        dayOfWeek: 5,
        startTime: '15:00',
        endTime: '17:00',
        location: 'Ruang Dosen / Online',
        startDate: utcDateDaysAgo(35),
        recurrenceWeeks: 16,
        published: true,
        quota: 10,
        bimbinganMode: 'hybrid',
        asyncQuota: 5,
      },
    });
    console.log(`Seeded sample ScheduleActivity: ${activity.title}.`);
  }

  let created = 0;
  for (const sample of SAMPLE_SESSIONS) {
    if (existingCount + created >= SAMPLE_SESSIONS.length) break;
    const date = utcDateDaysAgo(sample.daysAgo);
    const existingEntry = await prisma.thesisProgress.findUnique({
      where: { thesisStudentId_date: { thesisStudentId: student.id, date } },
    });
    if (existingEntry) continue;

    await prisma.scheduleBooking.upsert({
      where: {
        scheduleActivityId_date_thesisStudentId: {
          scheduleActivityId: activity.id,
          date,
          thesisStudentId: student.id,
        },
      },
      update: {},
      create: {
        scheduleActivityId: activity.id,
        date,
        thesisStudentId: student.id,
        seatMode: 'sync_luring',
      },
    });

    const progress = await prisma.thesisProgress.create({
      data: {
        thesisStudentId: student.id,
        date,
        notes: sample.notes,
        driveLink: sample.driveLink,
        status: sample.status,
        dosenNotes: sample.dosenNotes,
      },
    });

    await prisma.thesisDocument.create({
      data: {
        thesisStudentId: student.id,
        thesisProgressId: progress.id,
        category: sample.category,
        title: sample.docTitle,
        driveLink: sample.driveLink,
        status: sample.status,
        dosenNotes: sample.dosenNotes,
      },
    });
    created += 1;
  }

  console.log(
    `Seeded ${created} sample bimbingan session(s) for ${student.name} (total now ${existingCount + created}).`,
  );
}

if (require.main === module) {
  const prisma = new PrismaClient();
  const force = process.argv.includes('--force');
  seedLocalBimbingan(prisma, { force })
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
