export interface PlagiarismCheckLike {
  id: string;
  thesisStudentId?: string;
  status: string;
  createdAt: string;
  thesisStudent: { nim: string; name: string | null; email?: string | null };
}

export interface GroupedPlagiarismCheck<T extends PlagiarismCheckLike> {
  key: string;
  latest: T;
  history: T[];
}

/**
 * Collapses multiple PlagiarismCheckRequest rows for the same student (e.g. an
 * older "Perlu Revisi" attempt followed by a resubmission that is "Menunggu" or
 * "Disetujui") into one card per student, keeping the newest row as `latest`
 * and older attempts in `history` (newest first).
 */
export function groupPlagiarismChecksByStudent<T extends PlagiarismCheckLike>(
  items: readonly T[],
): GroupedPlagiarismCheck<T>[] {
  const sorted = [...items].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const byStudent = new Map<string, GroupedPlagiarismCheck<T>>();

  for (const item of sorted) {
    const key = item.thesisStudentId || item.thesisStudent.nim;
    const existing = byStudent.get(key);
    if (!existing) {
      byStudent.set(key, { key, latest: item, history: [] });
    } else {
      existing.history.push(item);
    }
  }

  return Array.from(byStudent.values());
}
