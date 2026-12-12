import * as fc from 'fast-check';
import { HttpException } from '@nestjs/common';
import {
  assertMatchingSignature,
  assertPlainTextContent,
  assertXlsxArchive,
  contentDispositionHeader,
  hasMatchingSignature,
  sanitizeUploadFilename,
} from '../../src/common/upload-safety';
import { fuzzString } from './arbitraries';
import { FUZZ_RUNS, FUZZ_SEED } from './settings';

const params = { numRuns: FUZZ_RUNS * 40, seed: FUZZ_SEED };

const MIMETYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/zip',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/markdown',
  'image/svg+xml',
  'text/html',
  '',
  '__proto__',
  'constructor',
];

describe('upload-safety (property-based)', () => {
  it('sanitizeUploadFilename never yields a path, control char, quote or >150 chars', () => {
    fc.assert(
      fc.property(fuzzString, (name) => {
        const out = sanitizeUploadFilename(name);
        expect(out.length).toBeGreaterThan(0);
        expect(out.length).toBeLessThanOrEqual(150);
        expect(out).not.toMatch(/[\\/]/);
        expect(out).not.toMatch(/["\\]/);
        // eslint-disable-next-line no-control-regex
        expect(out).not.toMatch(/[\u0000-\u001f\u007f]/);
        expect(out).toBe(out.trim());
      }),
      params,
    );
  });

  it('sanitizeUploadFilename is idempotent', () => {
    fc.assert(
      fc.property(fuzzString, (name) => {
        const once = sanitizeUploadFilename(name);
        expect(sanitizeUploadFilename(once)).toBe(once);
      }),
      params,
    );
  });

  it('contentDispositionHeader is one printable-ASCII header line', () => {
    fc.assert(
      fc.property(
        fc.constantFrom<'attachment' | 'inline'>('attachment', 'inline'),
        fuzzString,
        (type, name) => {
          const header = contentDispositionHeader(type, name);
          expect(header).toMatch(/^(attachment|inline);/);
          // Node rejects anything outside this range in a header value.
          expect(header).toMatch(/^[\x20-\x7e]+$/);
          expect(header).not.toMatch(/[\r\n]/);
        },
      ),
      params,
    );
  });

  it('signature checks accept any bytes without throwing, and only ever return a boolean', () => {
    fc.assert(
      fc.property(
        fc.uint8Array({ maxLength: 64 }).map((bytes) => Buffer.from(bytes)),
        fc.constantFrom(...MIMETYPES),
        (buffer, mimetype) => {
          expect(typeof hasMatchingSignature(buffer, mimetype)).toBe('boolean');
        },
      ),
      params,
    );
  });

  it('assert* helpers only ever fail with an HttpException, never an internal error', () => {
    fc.assert(
      fc.property(
        fc.uint8Array({ maxLength: 20_000 }).map((bytes) => Buffer.from(bytes)),
        fc.constantFrom(...MIMETYPES),
        (buffer, mimetype) => {
          const checks = [
            () => assertMatchingSignature({ buffer, mimetype }, 'x'),
            () => assertXlsxArchive({ buffer }),
            () => assertPlainTextContent({ buffer }),
          ];
          for (const check of checks) {
            try {
              check();
            } catch (error) {
              expect(error).toBeInstanceOf(HttpException);
            }
          }
        },
      ),
      params,
    );
  });

  it('a payload that starts with a real magic number but a lying mimetype is refused', () => {
    const pdf = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(32)]);
    fc.assert(
      fc.property(
        fc.constantFrom(
          'image/png',
          'image/jpeg',
          'image/webp',
          'application/zip',
        ),
        (mimetype) => {
          expect(hasMatchingSignature(pdf, mimetype)).toBe(false);
        },
      ),
      { ...params, numRuns: 20 },
    );
  });
});
