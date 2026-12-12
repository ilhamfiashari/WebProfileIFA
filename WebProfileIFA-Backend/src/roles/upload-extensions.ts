// Surveyed from what the real upload controllers already accept (see
// src/common/upload-safety.ts callers across courses materials, thesis
// documents, perwalian/quality chatbot documents, feedback reports,
// plagiarism checks, and generic image uploads). Used only to validate what
// a role's upload policy may list — the existing upload controllers each
// still hardcode their own allowed types independently and don't consult
// this list.
export const ALLOWED_UPLOAD_EXTENSIONS = [
  'pdf',
  'doc',
  'docx',
  'ppt',
  'pptx',
  'xls',
  'xlsx',
  'jpg',
  'jpeg',
  'png',
  'gif',
  'webp',
  'md',
  'txt',
  'zip',
] as const;

export type UploadExtension = (typeof ALLOWED_UPLOAD_EXTENSIONS)[number];
