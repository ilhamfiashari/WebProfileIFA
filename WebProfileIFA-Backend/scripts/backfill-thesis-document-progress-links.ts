import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Documents created before the thesisProgressId column existed were always
// submitted in the same request flow as their progress entry (progress
// first, then the document immediately after), so their createdAt
// timestamps are only milliseconds apart. That's the only signal available
// to retroactively link them — this script is idempotent (only touches rows
// where thesisProgressId is still null), so it's safe to run again after
// every deploy that introduces new pre-existing, unlinked documents.
const MATCH_WINDOW_MS = 60_000;

async function main() {
  const documents = await prisma.thesisDocument.findMany({ where: { thesisProgressId: null } });
  if (documents.length === 0) {
    console.log('No documents need backfilling.');
    return;
  }

  const studentIds = [...new Set(documents.map((doc) => doc.thesisStudentId))];
  const progressByStudent = new Map<string, { id: string; createdAt: Date }[]>();
  for (const studentId of studentIds) {
    const rows = await prisma.thesisProgress.findMany({
      where: { thesisStudentId: studentId },
      select: { id: true, createdAt: true },
    });
    progressByStudent.set(studentId, rows);
  }

  const claimed = new Set<string>();
  let linked = 0;
  for (const document of documents) {
    const candidates = progressByStudent.get(document.thesisStudentId) ?? [];
    let best: { id: string; createdAt: Date } | null = null;
    let bestDiff = Infinity;
    for (const candidate of candidates) {
      if (claimed.has(candidate.id)) continue;
      const diff = Math.abs(candidate.createdAt.getTime() - document.createdAt.getTime());
      if (diff < bestDiff) {
        bestDiff = diff;
        best = candidate;
      }
    }
    if (best && bestDiff <= MATCH_WINDOW_MS) {
      await prisma.thesisDocument.update({
        where: { id: document.id },
        data: { thesisProgressId: best.id },
      });
      claimed.add(best.id);
      linked += 1;
      console.log(
        `Linked document ${document.id} (${document.category}) -> progress ${best.id} (delta ${bestDiff}ms)`,
      );
    } else {
      console.log(
        `No match for document ${document.id} (${document.category}), createdAt=${document.createdAt.toISOString()} — left unlinked.`,
      );
    }
  }
  console.log(`Done. Linked ${linked}/${documents.length} documents.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
