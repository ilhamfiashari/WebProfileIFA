import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreatePostDto } from './create-post.dto';

const base = { slug: 'a', title: 'T', summary: 'S', content: 'C' };
const errorsFor = async (extra: object) =>
  validate(plainToInstance(CreatePostDto, { ...base, ...extra }), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });

describe('CreatePostDto: references, related posts and version label', () => {
  it('accepts a well-formed reference list', async () => {
    expect(
      await errorsFor({
        references: [
          {
            title: 'RFC 9106',
            authors: 'Biryukov',
            year: '2021',
            url: 'https://www.rfc-editor.org/rfc/rfc9106',
          },
          { title: 'Only a title' },
        ],
        relatedSlugs: ['b', 'c'],
        versionLabel: 'Draft disimpan',
      }),
    ).toEqual([]);
  });

  it.each([
    ['a reference without a title', { references: [{ authors: 'X' }] }],
    ['a non-numeric year', { references: [{ title: 'T', year: '20x1' }] }],
    [
      'a javascript: link',
      { references: [{ title: 'T', url: 'javascript:alert(1)' }] },
    ],
    [
      'more than 50 references',
      { references: Array.from({ length: 51 }, () => ({ title: 'T' })) },
    ],
    [
      'more than 6 related posts',
      { relatedSlugs: ['1', '2', '3', '4', '5', '6', '7'] },
    ],
    ['an over-long version label', { versionLabel: 'x'.repeat(81) }],
  ])('rejects %s', async (_name, extra) => {
    expect((await errorsFor(extra)).length).toBeGreaterThan(0);
  });
});
