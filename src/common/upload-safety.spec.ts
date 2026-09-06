import { BadRequestException } from '@nestjs/common';
import {
  assertMatchingSignature,
  assertXlsxArchive,
  contentDispositionHeader,
  hasMatchingSignature,
  sanitizeUploadFilename,
} from './upload-safety';

const PDF = Buffer.from('%PDF-1.7\n...');
const ZIP = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]);
const WEBP = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.from([0x00, 0x00, 0x00, 0x00]),
  Buffer.from('WEBP'),
]);
const HTML = Buffer.from('<html><script>alert(1)</script></html>');

describe('upload signature checks', () => {
  it('accepts bytes that match the declared type', () => {
    expect(hasMatchingSignature(PDF, 'application/pdf')).toBe(true);
    expect(hasMatchingSignature(PNG, 'image/png')).toBe(true);
    expect(hasMatchingSignature(JPEG, 'image/jpeg')).toBe(true);
    expect(hasMatchingSignature(WEBP, 'image/webp')).toBe(true);
    expect(
      hasMatchingSignature(
        ZIP,
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ),
    ).toBe(true);
  });

  it('rejects a payload wearing someone else’s mimetype', () => {
    expect(hasMatchingSignature(HTML, 'application/pdf')).toBe(false);
    expect(hasMatchingSignature(HTML, 'image/png')).toBe(false);
    expect(hasMatchingSignature(PDF, 'image/jpeg')).toBe(false);
    // RIFF header without the WEBP tag — a .wav, say.
    expect(
      hasMatchingSignature(Buffer.from('RIFF....WAVE'), 'image/webp'),
    ).toBe(false);
  });

  it('rejects mimetypes we have no signature for at all', () => {
    expect(hasMatchingSignature(PDF, 'application/octet-stream')).toBe(false);
    expect(hasMatchingSignature(HTML, 'text/html')).toBe(false);
  });

  it('throws BadRequest rather than letting a mismatch through', () => {
    expect(() =>
      assertMatchingSignature(
        { buffer: HTML, mimetype: 'application/pdf' },
        'nope',
      ),
    ).toThrow(BadRequestException);
    expect(() =>
      assertMatchingSignature(
        { buffer: PDF, mimetype: 'application/pdf' },
        'nope',
      ),
    ).not.toThrow();
  });

  it('requires imports to be real zip archives', () => {
    expect(() => assertXlsxArchive({ buffer: ZIP })).not.toThrow();
    expect(() => assertXlsxArchive({ buffer: HTML })).toThrow(
      BadRequestException,
    );
  });
});

describe('filename sanitisation', () => {
  it('strips path separators so a name can never walk out of its directory', () => {
    expect(sanitizeUploadFilename('../../etc/passwd')).toBe('passwd');
    expect(sanitizeUploadFilename('..\\..\\windows\\system32')).toBe(
      'system32',
    );
  });

  it('strips quotes and control characters that would break a header', () => {
    expect(sanitizeUploadFilename('evil"; filename="x')).toBe(
      'evil; filename=x',
    );
    expect(sanitizeUploadFilename('bad\r\nX-Injected: 1')).toBe(
      'badX-Injected: 1',
    );
  });

  it('falls back when nothing usable is left', () => {
    expect(sanitizeUploadFilename('///')).toBe('berkas');
    expect(sanitizeUploadFilename('"')).toBe('berkas');
  });

  it('bounds the length', () => {
    expect(sanitizeUploadFilename('a'.repeat(500)).length).toBe(150);
  });
});

describe('content-disposition header', () => {
  it('never emits an unescaped quote from a hostile filename', () => {
    const header = contentDispositionHeader(
      'attachment',
      'evil"; filename="payload.exe',
    );
    expect(header.match(/"/g)?.length).toBe(2);
    expect(header.startsWith('attachment; filename="')).toBe(true);
  });

  it('carries non-ASCII names through the RFC 5987 form', () => {
    const header = contentDispositionHeader('attachment', '笔记.pdf');
    expect(header).toContain("filename*=UTF-8''");
    expect(header).toContain(encodeURIComponent('笔记.pdf'));
    // The plain filename stays ASCII-only so old clients don't choke.
    expect(/filename="[\x20-\x7e]*"/.test(header)).toBe(true);
  });

  it('contains no CR/LF regardless of input', () => {
    const header = contentDispositionHeader('inline', 'a\r\nb.png');
    expect(header).not.toMatch(/[\r\n]/);
  });
});
