export type KanbanColumnId = "backlog" | "in_progress" | "review" | "revision" | "done";
export type KanbanPriority = "low" | "medium" | "high" | "urgent";
export type KanbanLabelColor = "slate" | "blue" | "emerald" | "amber" | "rose" | "violet" | "cyan";

export interface KanbanLabel {
  text: string;
  color: KanbanLabelColor;
}

export interface KanbanAssignee {
  email: string;
  name: string;
  nim?: string | null;
}

export interface KanbanTeamMember {
  id: string;
  studentId: string | null;
  email: string;
  name: string;
  nim: string | null;
  role: "owner" | "member";
  invitedByName?: string;
  createdAt?: string;
}

export interface AccessibleBoardItem {
  ownerId: string;
  ownerName: string;
  ownerNim: string;
  scheme: string;
  isOwner: boolean;
  memberCount: number;
}

export interface AvailableRiwayatDocument {
  sourceType: "thesis_document" | "thesis_progress";
  sourceId: string;
  title: string;
  category: string;
  url: string;
  status: string;
  createdAt: string;
}

export interface CapstoneCandidate {
  id: string;
  nim: string;
  name: string;
  email: string | null;
  scheme: string;
}

export interface KanbanAttachment {
  id: string;
  cardId: string;
  sourceType: "link" | "thesis_document" | "thesis_progress";
  sourceId: string | null;
  title: string;
  url: string;
  category: string | null;
  addedByRole: "student" | "admin";
  addedByName: string;
  createdAt: string;
}

export interface KanbanChecklistItem {
  id: string;
  cardId: string;
  title: string;
  done: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface KanbanComment {
  id: string;
  cardId: string;
  authorRole: "student" | "admin";
  authorName: string;
  body: string;
  createdAt: string;
}

export interface KanbanCard {
  id: string;
  thesisStudentId: string;
  column: KanbanColumnId;
  position: number;
  title: string;
  description: string | null;
  priority: KanbanPriority;
  category: string;
  labels: KanbanLabel[];
  assignees: KanbanAssignee[];
  dueDate: string | null;
  referenceLink: string | null;
  createdByRole: "student" | "admin";
  createdAt: string;
  updatedAt: string;
  checklists: KanbanChecklistItem[];
  comments: KanbanComment[];
  attachments: KanbanAttachment[];
  overdue?: boolean;
}

export interface KanbanActivity {
  id: string;
  thesisStudentId: string;
  studentName?: string;
  studentNim?: string;
  cardId: string | null;
  actorRole: "student" | "admin";
  actorName: string;
  action: string;
  cardTitle: string;
  fromColumn: string | null;
  toColumn: string | null;
  detail: string | null;
  createdAt: string;
}

export interface KanbanBoardStats {
  total: number;
  byColumn: Record<KanbanColumnId, number>;
  donePercent: number;
  overdueCount: number;
}

export interface KanbanBoardResponse {
  student: {
    id: string;
    nim: string;
    name: string | null;
    email: string | null;
    thesisTitle: string | null;
    scheme: string | null;
    status: string;
  };
  currentUser?: {
    id: string;
    email: string | null;
    name: string;
    nim: string;
    isOwner: boolean;
  };
  accessibleBoards?: AccessibleBoardItem[];
  teamMembers?: KanbanTeamMember[];
  availableDocuments?: AvailableRiwayatDocument[];
  isCapstone?: boolean;
  cards: KanbanCard[];
  activities: KanbanActivity[];
  stats: KanbanBoardStats;
}

export interface AdminKanbanStudentSummary {
  studentId: string;
  nim: string;
  name: string;
  email: string | null;
  thesisTitle: string | null;
  scheme: string;
  status: string;
  teamMemberCount?: number;
  total: number;
  byColumn: Record<KanbanColumnId, number>;
  donePercent: number;
  overdueCount: number;
  lastActivityAt: string | null;
  lastActivityDetail: string | null;
  lastActivityActorRole: "student" | "admin" | null;
}

export interface AdminKanbanOverviewResponse {
  totals: {
    students: number;
    activeStudents: number;
    totalCards: number;
    inProgress: number;
    review: number;
    revision: number;
    done: number;
    overdue: number;
    todayActivities: number;
  };
  students: AdminKanbanStudentSummary[];
  recentActivities: KanbanActivity[];
}

export const KANBAN_COLUMNS: ReadonlyArray<{
  id: KanbanColumnId;
  labelId: string;
  labelEn: string;
  hintId: string;
  hintEn: string;
  dotClass: string;
  headerBgClass: string;
  ringClass: string;
}> = [
  {
    id: "backlog",
    labelId: "Rencana",
    labelEn: "Backlog",
    hintId: "Daftar tugas yang direncanakan",
    hintEn: "Planned thesis tasks",
    dotClass: "bg-slate-400",
    headerBgClass: "border-t-slate-400",
    ringClass: "ring-slate-400/50",
  },
  {
    id: "in_progress",
    labelId: "Sedang Dikerjakan",
    labelEn: "In Progress",
    hintId: "Tugas yang aktif dikerjakan",
    hintEn: "Actively being worked on",
    dotClass: "bg-blue-500",
    headerBgClass: "border-t-blue-500",
    ringClass: "ring-blue-500/50",
  },
  {
    id: "review",
    labelId: "Siap Review Dosen",
    labelEn: "Ready for Review",
    hintId: "Menunggu pengecekan dosen pembimbing",
    hintEn: "Awaiting supervisor review",
    dotClass: "bg-violet-500",
    headerBgClass: "border-t-violet-500",
    ringClass: "ring-violet-500/50",
  },
  {
    id: "revision",
    labelId: "Revisi",
    labelEn: "Revision",
    hintId: "Perlu perbaikan sesuai catatan dosen",
    hintEn: "Needs updates per feedback",
    dotClass: "bg-amber-500",
    headerBgClass: "border-t-amber-500",
    ringClass: "ring-amber-500/50",
  },
  {
    id: "done",
    labelId: "Selesai",
    labelEn: "Done",
    hintId: "Tugas telah tuntas",
    hintEn: "Completed tasks",
    dotClass: "bg-emerald-500",
    headerBgClass: "border-t-emerald-500",
    ringClass: "ring-emerald-500/50",
  },
];

export const KANBAN_CATEGORIES = [
  "Umum",
  "Bab I",
  "Bab II",
  "Bab III",
  "Implementasi",
  "Pengujian",
  "Bab IV-V",
  "Revisi Sidang",
  "Administrasi",
] as const;

export const PRIORITY_META: Record<
  KanbanPriority,
  { labelId: string; labelEn: string; className: string }
> = {
  low: {
    labelId: "Rendah",
    labelEn: "Low",
    className:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700",
  },
  medium: {
    labelId: "Sedang",
    labelEn: "Medium",
    className:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
  },
  high: {
    labelId: "Tinggi",
    labelEn: "High",
    className:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
  },
  urgent: {
    labelId: "Mendesak",
    labelEn: "Urgent",
    className:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
  },
};

export const LABEL_COLOR_CLASS: Record<KanbanLabelColor, string> = {
  slate: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  blue: "bg-blue-100 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300",
  emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300",
  amber: "bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300",
  rose: "bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300",
  violet: "bg-violet-100 text-violet-700 dark:bg-violet-950/80 dark:text-violet-300",
  cyan: "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/80 dark:text-cyan-300",
};

export const LABEL_COLOR_SWATCH: Record<KanbanLabelColor, string> = {
  slate: "bg-slate-500",
  blue: "bg-blue-500",
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  violet: "bg-violet-500",
  cyan: "bg-cyan-500",
};
