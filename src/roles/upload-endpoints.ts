// Every real file-upload field in this API, surveyed from the controllers
// that call src/common/upload-safety.ts (grep FileInterceptor/UploadedFile
// across src/). This is a fixed, closed list — an UploadRule can only
// reference one of these keys (DTO-validated via @IsIn), because there is no
// way to "add" an upload endpoint from the admin panel; one only exists once
// it's written into a controller. defaultExtensions/defaultMaxSizeKb mirror
// what that controller already hardcodes today (see the cited constant/
// assertMatchingSignature call) — they seed the UploadRule row, not override
// it.
export type UploadEndpoint = {
  key: string;
  name: string;
  description: string;
  method: string;
  path: string;
  moduleKey: string;
  defaultExtensions: readonly string[];
  defaultMaxSizeKb: number;
  defaultMaxFiles: number;
};

export const UPLOAD_ENDPOINTS: readonly UploadEndpoint[] = [
  {
    key: 'uploads-image',
    name: 'Upload Gambar Umum',
    description:
      'Gambar sampul untuk post, proyek, dan konten lain (uploads.controller.ts).',
    method: 'POST',
    path: '/uploads/image',
    moduleKey: 'media',
    defaultExtensions: ['png', 'jpg', 'jpeg'],
    defaultMaxSizeKb: 1024,
    defaultMaxFiles: 1,
  },
  {
    key: 'course-materials-file',
    name: 'Upload Materi Mata Kuliah',
    description:
      'File materi perkuliahan yang dilampirkan pada satu pertemuan.',
    method: 'POST',
    path: '/course-materials/:id/files',
    moduleKey: 'courses',
    defaultExtensions: ['pdf'],
    defaultMaxSizeKb: 1024,
    defaultMaxFiles: 1,
  },
  {
    key: 'thesis-progress-file',
    name: 'Upload Dokumen Progress Bimbingan',
    description:
      'Dokumen yang dilampirkan mahasiswa pada catatan progress bimbingan tugas akhir.',
    method: 'POST',
    path: '/thesis-students/me/progress',
    moduleKey: 'bimbingan',
    defaultExtensions: ['pdf', 'docx'],
    defaultMaxSizeKb: 1024,
    defaultMaxFiles: 1,
  },
  {
    key: 'thesis-signature',
    name: 'Upload Tanda Tangan Mahasiswa',
    description:
      'Gambar tanda tangan mahasiswa untuk surat persetujuan tugas akhir.',
    method: 'POST',
    path: '/thesis-students/me/signature',
    moduleKey: 'bimbingan',
    defaultExtensions: ['png', 'jpg', 'jpeg'],
    defaultMaxSizeKb: 1024,
    defaultMaxFiles: 1,
  },
  {
    key: 'thesis-import',
    name: 'Import Data Mahasiswa Bimbingan',
    description: 'Import massal data mahasiswa bimbingan dari file Excel.',
    method: 'POST',
    path: '/thesis-students/import',
    moduleKey: 'bimbingan',
    defaultExtensions: ['xlsx'],
    defaultMaxSizeKb: 2048,
    defaultMaxFiles: 1,
  },
  {
    key: 'perwalian-chatbot-document',
    name: 'Upload Dokumen Chatbot Perwalian',
    description: 'Dokumen sumber yang diindeks untuk chatbot perwalian.',
    method: 'POST',
    path: '/perwalian-chatbot/documents',
    moduleKey: 'chatbot-perwalian',
    defaultExtensions: ['pdf', 'pptx'],
    defaultMaxSizeKb: 5120,
    defaultMaxFiles: 1,
  },
  {
    key: 'perwalian-issue-attachment',
    name: 'Upload Lampiran Kendala Perwalian',
    description:
      'Lampiran bukti yang disertakan mahasiswa saat melaporkan kendala perwalian.',
    method: 'POST',
    path: '/perwalian/issues',
    moduleKey: 'chatbot-perwalian',
    defaultExtensions: ['png', 'jpg', 'jpeg', 'pdf'],
    defaultMaxSizeKb: 1024,
    defaultMaxFiles: 1,
  },
  {
    key: 'quality-chatbot-document',
    name: 'Upload Dokumen Chatbot Penjaminan Mutu',
    description: 'Dokumen sumber yang diindeks untuk chatbot penjaminan mutu.',
    method: 'POST',
    path: '/quality-chatbot/documents',
    moduleKey: 'chatbot-penjaminan-mutu',
    defaultExtensions: ['pdf', 'docx', 'xlsx', 'md'],
    defaultMaxSizeKb: 5120,
    defaultMaxFiles: 1,
  },
  {
    key: 'feedback-report-screenshot',
    name: 'Upload Screenshot Laporan',
    description:
      'Tangkapan layar yang dilampirkan mahasiswa saat mengirim laporan bug/saran.',
    method: 'POST',
    path: '/feedback-reports',
    moduleKey: 'laporan',
    defaultExtensions: ['png', 'jpg', 'jpeg'],
    defaultMaxSizeKb: 500,
    defaultMaxFiles: 1,
  },
  {
    key: 'plagiarism-bap-document',
    name: 'Upload Dokumen BAP Plagiarisme',
    description:
      'Berita Acara Pemeriksaan hasil cek plagiarisme yang diunggah mahasiswa.',
    method: 'POST',
    path: '/plagiarism-checks/me',
    moduleKey: 'bimbingan',
    defaultExtensions: ['pdf'],
    defaultMaxSizeKb: 1024,
    defaultMaxFiles: 1,
  },
  {
    key: 'schedule-import-seminar',
    name: 'Import Jadwal Seminar',
    description: 'Import massal jadwal seminar/sidang dari file Excel.',
    method: 'POST',
    path: '/schedule-activities/import-seminar',
    moduleKey: 'schedule',
    defaultExtensions: ['xlsx'],
    defaultMaxSizeKb: 2048,
    defaultMaxFiles: 1,
  },
] as const;

export const UPLOAD_ENDPOINT_KEYS = UPLOAD_ENDPOINTS.map((e) => e.key);

export function findUploadEndpoint(key: string): UploadEndpoint | undefined {
  return UPLOAD_ENDPOINTS.find((e) => e.key === key);
}
