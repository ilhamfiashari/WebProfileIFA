import * as fc from 'fast-check';

// Strings that have broken real parsers, ORMs and renderers: injection
// probes, path traversal, header splitting, prototype pollution keys,
// oversized and non-UTF-8-safe input. Mixed with fully random strings so the
// fuzzer is not limited to what we thought of.
export const NASTY_STRINGS = [
  '',
  ' ',
  'null',
  'undefined',
  'true',
  '0',
  '-1',
  '9'.repeat(400),
  'A'.repeat(70_000),
  "' OR '1'='1",
  "'; DROP TABLE AdminUser;--",
  '" OR ""="',
  '1 UNION SELECT NULL,NULL--',
  '<script>alert(1)</script>',
  '"><img src=x onerror=alert(1)>',
  '{{7*7}}',
  '${7*7}',
  '`id`',
  '$(id)',
  '; ls -la',
  '| cat /etc/passwd',
  '../../../../etc/passwd',
  '..\\..\\..\\windows\\win.ini',
  '%2e%2e%2f%2e%2e%2fetc%2fpasswd',
  '....//....//etc/passwd',
  'file:///etc/passwd',
  'http://127.0.0.1:22/',
  'http://169.254.169.254/latest/meta-data/',
  'javascript:alert(1)',
  'a\r\nSet-Cookie: pwned=1',
  'a\nX-Injected: 1',
  '\u0000',
  'a\u0000b.png',
  '\uD800',
  '\uFFFF',
  '\u202Eexe.pdf',
  '__proto__',
  'constructor',
  'prototype',
  '%',
  '%00',
  '%zz',
  '*',
  '$ne',
  '(?:a+)+$',
  'a'.repeat(5000) + '!',
  'x@x',
  'admin@if.itera.ac.id',
  '0000-00-00',
  '2026-02-30',
  '9999-12-31T23:59:59.999Z',
  '-0',
  '1e309',
  'NaN',
  '[object Object]',
];

export const fuzzString = fc.oneof(
  { weight: 3, arbitrary: fc.constantFrom(...NASTY_STRINGS) },
  { weight: 3, arbitrary: fc.string({ maxLength: 60 }) },
  { weight: 1, arbitrary: fc.string({ unit: 'binary', maxLength: 60 }) },
  { weight: 1, arbitrary: fc.string({ unit: 'grapheme', maxLength: 30 }) },
);

const POLLUTION_KEYS = ['__proto__', 'constructor', 'prototype', 'toString'];
const FIELD_NAMES = [
  'id',
  'email',
  'name',
  'title',
  'slug',
  'content',
  'url',
  'date',
  'status',
  'role',
  'roleId',
  'password',
  'token',
  'code',
  'reason',
  'order',
  'quota',
  'page',
  'limit',
  'isAdmin',
];

export const fuzzKey = fc.oneof(
  fc.constantFrom(...FIELD_NAMES),
  fc.constantFrom(...POLLUTION_KEYS),
  fuzzString,
);

const scalar = fc.oneof(
  fuzzString,
  fc.integer(),
  fc.double({ noNaN: false }),
  fc.boolean(),
  fc.constant(null),
  fc.constantFrom(
    Number.MAX_SAFE_INTEGER,
    Number.MIN_SAFE_INTEGER,
    2 ** 63,
    -(2 ** 31) - 1,
    1e21,
    -0,
  ),
);

/** Arbitrary JSON-ish value, nested a few levels, with hostile keys. */
export const fuzzValue = fc.letrec((tie) => ({
  value: fc.oneof(
    { depthSize: 'small', maxDepth: 4 },
    scalar,
    tie('array'),
    tie('object'),
  ),
  array: fc.array(tie('value'), { maxLength: 6 }),
  object: fc
    .array(fc.tuple(fuzzKey, tie('value')), { maxLength: 8 })
    .map((entries) => {
      const out: Record<string, unknown> = {};
      for (const [key, value] of entries) {
        // `__proto__` as a plain assignment would change the prototype of
        // `out` here instead of being sent; define it as an own property so
        // JSON.stringify really emits it.
        Object.defineProperty(out, key, {
          value,
          enumerable: true,
          configurable: true,
          writable: true,
        });
      }
      return out;
    }),
})).value;

export type FuzzBody =
  | { kind: 'none' }
  | { kind: 'json'; value: unknown }
  | { kind: 'raw-json'; text: string }
  | { kind: 'text'; text: string }
  | { kind: 'form'; fields: [string, string][] }
  | { kind: 'huge'; size: number };

export const fuzzBody: fc.Arbitrary<FuzzBody> = fc.oneof(
  { weight: 2, arbitrary: fc.constant<FuzzBody>({ kind: 'none' }) },
  {
    weight: 6,
    arbitrary: fuzzValue.map<FuzzBody>((value) => ({ kind: 'json', value })),
  },
  {
    weight: 2,
    arbitrary: fc
      .constantFrom(
        '{',
        '{"a":',
        '[1,2',
        '{"a":1}}',
        'null',
        '"',
        '\u0000',
        '{"__proto__":{"x":1}}',
      )
      .map<FuzzBody>((text) => ({ kind: 'raw-json', text })),
  },
  {
    weight: 1,
    arbitrary: fuzzString.map<FuzzBody>((text) => ({ kind: 'text', text })),
  },
  {
    weight: 1,
    arbitrary: fc
      .array(fc.tuple(fuzzKey, fuzzString), { maxLength: 6 })
      .map<FuzzBody>((fields) => ({ kind: 'form', fields })),
  },
  {
    weight: 1,
    arbitrary: fc
      .constantFrom(200_000, 2_000_000)
      .map<FuzzBody>((size) => ({ kind: 'huge', size })),
  },
);

export const fuzzQuery = fc.array(fc.tuple(fuzzKey, fuzzString), {
  maxLength: 6,
});
