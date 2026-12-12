import "server-only";
import { type NextRequest, NextResponse } from "next/server";

/**
 * Upload ceilings, mirroring what the backend's multer interceptors enforce.
 *
 * The backend limit alone isn't enough: these routes call `request.formData()`,
 * which buffers the whole body into this Next.js process *before* a single
 * byte is forwarded. A caller who sends a multi-gigabyte part therefore
 * exhausts our memory whatever multer would have said about it. Rejecting on
 * Content-Length first means an oversized upload costs us a header parse.
 */
export const UPLOAD_LIMITS = {
  /** thesis progress attachment (PDF/DOCX) */
  progressFile: 1024 * 1024,
  /** plagiarism-check BAP document (PDF) */
  bapDocument: 1024 * 1024,
  /** bug-report screenshot */
  feedbackScreenshot: 500 * 1024,
  /** .xlsx imports (students, seminar schedule) */
  excelImport: 2 * 1024 * 1024,
  /** course material PDF — one file */
  courseMaterial: 1024 * 1024,
  /** course material upload — the whole multi-file request body, up to
   * MAX_FILES_PER_UPLOAD (10) files at the per-file cap above. */
  courseMaterialBatch: 10 * 1024 * 1024,
  /** admin content image */
  image: 1024 * 1024,
  /** Perwalian chatbot reference document (PDF/PPTX) — one file */
  perwalianDocument: 5 * 1024 * 1024,
  /** Perwalian chatbot upload — the whole multi-file request body, up to
   * MAX_FILES_PER_UPLOAD (10) files at the per-file cap above. */
  perwalianDocumentBatch: 30 * 1024 * 1024,
  /** Perwalian "kendala kuliah" attachment (PNG/JPG/PDF) */
  perwalianIssueAttachment: 1024 * 1024,
  /** student's own signature image (PNG/JPG), embedded into generated documents */
  thesisSignature: 1024 * 1024,
  /** Chatbot Penjaminan Mutu reference document (PDF/DOCX/XLSX) — one file */
  qualityChatbotDocument: 5 * 1024 * 1024,
  /** Chatbot Penjaminan Mutu upload — the whole multi-file request body, up to
   * MAX_FILES_PER_UPLOAD (10) files at the per-file cap above. */
  qualityChatbotDocumentBatch: 30 * 1024 * 1024,
} as const;

/**
 * A little headroom over the file limit for the multipart envelope itself —
 * boundaries, part headers, and the other text fields travelling alongside.
 */
const MULTIPART_OVERHEAD_BYTES = 64 * 1024;

/**
 * Returns a 413 response when the declared body is too large, or null when the
 * request may proceed. A missing/garbled Content-Length returns null: chunked
 * uploads are still bounded by the post-parse `isWithinLimit` check below and
 * by the backend's own multer limit.
 */
export function rejectOversizedBody(request: NextRequest, maxBytes: number): NextResponse | null {
  const declared = Number(request.headers.get("content-length"));
  if (!Number.isFinite(declared) || declared <= 0) return null;
  if (declared <= maxBytes + MULTIPART_OVERHEAD_BYTES) return null;

  return NextResponse.json(
    { message: `Ukuran file melebihi batas ${Math.round(maxBytes / 1024)}KB.` },
    { status: 413 },
  );
}

/** Second gate, applied to the parsed part, for requests that arrived chunked. */
export function isWithinLimit(file: Blob, maxBytes: number): boolean {
  return file.size <= maxBytes;
}

export function tooLargeResponse(maxBytes: number): NextResponse {
  return NextResponse.json(
    { message: `Ukuran file melebihi batas ${Math.round(maxBytes / 1024)}KB.` },
    { status: 413 },
  );
}
