import { BadRequestException } from '@nestjs/common';

/**
 * A multipart part's `Content-Type` is whatever the client typed into it —
 * it says nothing about what the bytes actually are. Every upload route
 * already checks the declared mimetype against an allow-list; these helpers
 * add the second half of that check: the file's own leading bytes must
 * match the format it claims to be.
 *
 * That matters most on the routes any logged-in student can reach (progress
 * attachments, bug-report screenshots): without it, "application/pdf" is
 * enough to park arbitrary content — an HTML page, a script — in our upload
 * directory under a .pdf name. Serving already sets nosniff and, for
 * documents, `Content-Disposition: attachment`, so this is defence in depth
 * rather than the only thing standing in the way.
 */

type Signature = { offset: number; bytes: number[] };

// One entry per mimetype we accept anywhere. `null` means "no fixed magic
// number" and is never used — every accepted type below has one.
const SIGNATURES_BY_MIMETYPE: Record<string, Signature[]> = {
  // %PDF
  'application/pdf': [{ offset: 0, bytes: [0x25, 0x50, 0x44, 0x46] }],
  // DOCX is a ZIP container: PK\x03\x04 (also PK\x05\x06 / PK\x07\x08 for
  // empty and spanned archives, which Word itself never writes but which
  // are still legal ZIP headers).
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [
    { offset: 0, bytes: [0x50, 0x4b, 0x03, 0x04] },
    { offset: 0, bytes: [0x50, 0x4b, 0x05, 0x06] },
    { offset: 0, bytes: [0x50, 0x4b, 0x07, 0x08] },
  ],
  // XLSX is the same ZIP container as DOCX.
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': [
    { offset: 0, bytes: [0x50, 0x4b, 0x03, 0x04] },
    { offset: 0, bytes: [0x50, 0x4b, 0x05, 0x06] },
    { offset: 0, bytes: [0x50, 0x4b, 0x07, 0x08] },
  ],
  // PPTX is the same ZIP container as DOCX/XLSX.
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': [
    { offset: 0, bytes: [0x50, 0x4b, 0x03, 0x04] },
    { offset: 0, bytes: [0x50, 0x4b, 0x05, 0x06] },
    { offset: 0, bytes: [0x50, 0x4b, 0x07, 0x08] },
  ],
  // \x89PNG\r\n\x1a\n
  'image/png': [
    { offset: 0, bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  ],
  // JPEG SOI marker.
  'image/jpeg': [{ offset: 0, bytes: [0xff, 0xd8, 0xff] }],
  // RIFF....WEBP — the container tag sits at offset 8, past the file size.
  'image/webp': [
    { offset: 0, bytes: [0x52, 0x49, 0x46, 0x46] },
    { offset: 8, bytes: [0x57, 0x45, 0x42, 0x50] },
  ],
};

function matches(buffer: Buffer, signature: Signature): boolean {
  if (buffer.length < signature.offset + signature.bytes.length) return false;
  return signature.bytes.every(
    (byte, index) => buffer[signature.offset + index] === byte,
  );
}

/**
 * True when `buffer` really looks like `mimetype`. Unknown mimetypes return
 * false: a type we have no signature for is a type no route should be
 * accepting in the first place.
 */
export function hasMatchingSignature(
  buffer: Buffer,
  mimetype: string,
): boolean {
  // Own keys only: a client-supplied "constructor" / "__proto__" must not
  // resolve to something inherited from Object.prototype.
  if (!Object.hasOwn(SIGNATURES_BY_MIMETYPE, mimetype)) return false;
  const signatures = SIGNATURES_BY_MIMETYPE[mimetype];

  // WEBP needs every listed signature (RIFF header *and* WEBP tag); the
  // multi-entry ZIP types need any one of them. Splitting on "same offset"
  // distinguishes the two without a second flag per entry.
  const allAtOffsetZero = signatures.every(
    (signature) => signature.offset === 0,
  );
  return allAtOffsetZero
    ? signatures.some((signature) => matches(buffer, signature))
    : signatures.every((signature) => matches(buffer, signature));
}

export function assertMatchingSignature(
  file: { buffer: Buffer; mimetype: string },
  message: string,
): void {
  if (!hasMatchingSignature(file.buffer, file.mimetype)) {
    throw new BadRequestException(message);
  }
}

/**
 * Guards the .xlsx import routes. Those don't gate on mimetype at all —
 * browsers disagree on what they send for a spreadsheet — so check the one
 * thing that is always true of an .xlsx: it is a ZIP archive. Without this,
 * arbitrary bytes reach the ExcelJS parser.
 */
export function assertXlsxArchive(
  file: { buffer: Buffer },
  message = 'File harus berupa .xlsx yang valid.',
): void {
  const zipTypes =
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  if (!hasMatchingSignature(file.buffer, zipTypes)) {
    throw new BadRequestException(message);
  }
}

/**
 * Guards plain-text upload fields (currently just .md) — there's no magic
 * number for text the way there is for PDF/ZIP, so this instead rejects
 * anything that doesn't decode cleanly as UTF-8 or that contains a NUL byte
 * in its first few KB (a strong tell that it's actually binary data wearing
 * a text extension). A legitimate markdown file always passes; arbitrary
 * binary content doesn't reach the text extractor as if it were prose.
 */
export function assertPlainTextContent(
  file: { buffer: Buffer },
  message = 'File harus berupa teks biasa (UTF-8), bukan berkas biner.',
): void {
  const sample = file.buffer.subarray(0, 8192);
  if (sample.includes(0)) {
    throw new BadRequestException(message);
  }
  const decoder = new TextDecoder('utf-8', { fatal: true });
  try {
    decoder.decode(file.buffer);
  } catch {
    throw new BadRequestException(message);
  }
}

/**
 * Turns a client-supplied `originalname` into something safe to store and to
 * echo back in a `Content-Disposition` header: no path separators (so it can
 * never escape an upload directory if it is ever used to build a path), no
 * quotes or control characters (so it cannot break out of the header's
 * quoted-string), and bounded in length.
 */
export function sanitizeUploadFilename(
  name: string,
  fallback = 'berkas',
): string {
  const withoutPath = name.split(/[\\/]/).pop() ?? '';
  const cleaned = withoutPath
    // Control characters (CR/LF included) would be rejected outright by
    // Node's header writer, taking the whole download response with them.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, '')
    // A lone UTF-16 surrogate cannot be encoded: encodeURIComponent throws on
    // it, which turned a download of such a name into a 500.
    .replace(
      /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g,
      '\uFFFD',
    )
    .replace(/["\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, 150) || fallback;
}

/**
 * A `Content-Disposition` value that stays valid whatever the filename
 * contains: an ASCII-only `filename` for old clients plus the RFC 5987
 * `filename*` form that carries the real (possibly non-ASCII) name.
 */
export function contentDispositionHeader(
  type: 'attachment' | 'inline',
  filename: string,
): string {
  const safe = sanitizeUploadFilename(filename);
  const asciiFallback = safe.replace(/[^\x20-\x7e]/g, '_') || 'berkas';
  return `${type}; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(safe)}`;
}
