import {
  type EmailSpec,
  escapeMarkdown,
  plainNote,
  renderBilingualEmail,
  stripEmphasis,
} from './student-email';
import { studentEmailCopy } from './student-email-copy';

/** One language only (the twin is identical, so it is not repeated): what the old single-language renderer produced. */
const renderEmail = (single: EmailSpec) =>
  renderBilingualEmail({ category: 'bimbingan', id: single, en: single });

const spec = (paragraphs: string[]) =>
  renderEmail({
    subject: 's',
    heading: 'h',
    greeting: 'g',
    paragraphs,
  });

describe('student email rich text', () => {
  it('renders bold, italic, links and lists', () => {
    const { html } = spec([
      '**tebal** dan *miring*',
      '[Zoom](https://example.com/a?b=1&c=2)',
      '- satu',
      '- dua',
      '1. pertama',
      '2. kedua',
    ]);
    expect(html).toContain('<strong>tebal</strong>');
    expect(html).toContain('<em>miring</em>');
    expect(html).toContain('href="https://example.com/a?b=1&amp;c=2"');
    expect(html).toContain('<ul');
    expect(html).toContain('<li>dua</li>');
    expect(html).toContain('<ol');
    expect(html).toContain('<li>kedua</li>');
  });

  it('never lets author text become markup or non-http links', () => {
    const { html } = spec([
      '<script>alert(1)</script>',
      '[x](javascript:alert(1))',
      '[y](https://a.com/"onmouseover="alert(1))',
    ]);
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('href="javascript');
    expect(html).not.toContain('"onmouseover=');
  });

  it('strips markers for plain text', () => {
    expect(stripEmphasis('**a** *b* [c](https://d.id)')).toBe(
      'a b c (https://d.id)',
    );
  });

  it('shows a verification code large, escaped, and on its own line in the text', () => {
    const { html, text } = renderEmail({
      subject: 's',
      heading: 'Kode verifikasi',
      greeting: 'Halo,',
      paragraphs: ['Gunakan kode berikut:'],
      code: '123<456',
      closing: ['Berlaku 10 menit.'],
    });
    expect(html).toContain('font-size:36px');
    expect(html).toContain('123&lt;456');
    expect(html).not.toContain('123<456');
    expect(text.split('\n')).toContain('123<456');
  });
});

describe('renderBilingualEmail', () => {
  const idSpec: EmailSpec = {
    subject: 'Kode verifikasi Anda',
    heading: 'Kode masuk Anda',
    greeting: 'Halo Budi,',
    paragraphs: ['Masukkan kode ini. Berlaku **10 menit**.'],
    code: '482913',
    details: [['Waktu', 'Senin']],
    closing: ['Abaikan jika bukan Anda.'],
    cta: { label: 'Buka dashboard', url: 'https://a.id/x?a=1&b=2' },
    textLink: 'Dashboard: https://a.id/x',
  };
  const enSpec: EmailSpec = {
    subject: 'Your verification code',
    heading: 'Your sign-in code',
    greeting: 'Hello Budi,',
    paragraphs: ['Enter this code. It expires in **10 minutes**.'],
    code: '482913',
    details: [['Time', 'Monday']],
    closing: ['Ignore this if it was not you.'],
    cta: { label: 'Open dashboard', url: 'https://a.id/x?a=1&b=2' },
    textLink: 'Dashboard: https://a.id/x',
  };

  it('uses the Indonesian subject and puts each English twin right after its Indonesian piece', () => {
    const { subject, html, text } = renderBilingualEmail({
      category: 'code',
      id: idSpec,
      en: enSpec,
    });
    expect(subject).toBe('Kode verifikasi Anda');
    expect(html.indexOf('Kode masuk Anda')).toBeLessThan(
      html.indexOf('Your sign-in code'),
    );
    expect(html.indexOf('Masukkan kode ini')).toBeLessThan(
      html.indexOf('Enter this code'),
    );
    expect(html).toContain('<strong>10 menit</strong>');
    expect(html).toContain('Buka dashboard');
    expect(html).toContain('Open dashboard');
    expect(html).toContain('href="https://a.id/x?a=1&amp;b=2"');
    expect(html).toContain('Kode verifikasi · Verification code');
    const lines = text.split('\n');
    expect(lines.indexOf('Halo Budi,') + 1).toBe(lines.indexOf('Hello Budi,'));
    expect(lines).toContain('Masukkan kode ini. Berlaku 10 menit.');
    expect(lines.indexOf('Masukkan kode ini. Berlaku 10 menit.') + 1).toBe(
      lines.indexOf('Enter this code. It expires in 10 minutes.'),
    );
  });

  it('shows the code once, escapes data, and adds the callout and the footer reason', () => {
    const { html, text } = renderBilingualEmail({
      category: 'code',
      id: { ...idSpec, code: '12<34', greeting: 'Halo <b>,' },
      en: { ...enSpec, code: '12<34', greeting: 'Hello <b>,' },
      callout: { id: '**Jangan bagikan**', en: '**Never share**' },
      footerReason: { id: 'Alasan ID.', en: 'Reason EN.' },
    });
    expect(html.match(/12&lt;34/g)).toHaveLength(1);
    expect(html).not.toContain('12<34');
    expect(html).toContain('Halo &lt;b&gt;,');
    expect(html).toContain('<strong>Jangan bagikan</strong>');
    expect(html.indexOf('Alasan ID.')).toBeLessThan(
      html.indexOf('Email ini dikirim otomatis.'),
    );
    expect(html).toContain('Reason EN.');
    expect(text).toContain('Jangan bagikan');
    expect(text.split('\n').filter((l) => l === '12<34')).toHaveLength(1);
  });

  it('keeps the gap between identical id/en paragraphs, whose twin is not repeated', () => {
    const base = { subject: 's', heading: 'h', greeting: 'g' };
    const { html } = renderBilingualEmail({
      category: 'announcement',
      id: { ...base, paragraphs: ['Sama persis.', 'Berikutnya.'] },
      en: { ...base, paragraphs: ['Sama persis.', 'Next.'] },
    });
    expect(html.match(/Sama persis\./g)).toHaveLength(1);
    expect(html).toContain('<p style="margin:0 0 14px">Sama persis.</p>');
    expect(html.indexOf('Sama persis.')).toBeLessThan(
      html.indexOf('Berikutnya.'),
    );
  });

  it('appends English paragraphs, closing items and details that have no Indonesian counterpart', () => {
    const idOnly: EmailSpec = {
      subject: 's',
      heading: 'h',
      greeting: 'Halo,',
      paragraphs: ['Satu.'],
      details: [['Waktu', 'Senin']],
      closing: ['Penutup.'],
    };
    const { html, text } = renderBilingualEmail({
      category: 'admin',
      id: idOnly,
      en: {
        ...idOnly,
        greeting: 'Hello,',
        paragraphs: ['One.', 'Extra English paragraph.'],
        details: [
          ['Time', 'Monday'],
          ['Extra label', 'Extra value'],
        ],
        closing: ['Closing.', 'Extra closing.'],
      },
    });
    for (const piece of [
      'Extra English paragraph.',
      'Extra label',
      'Extra value',
      'Extra closing.',
    ]) {
      expect(html).toContain(piece);
      expect(text).toContain(piece);
    }
    expect(html).toMatch(
      /font-style:italic[^"]*">Extra English paragraph\.<\/p>/,
    );
  });

  it('ends the plain text with both footer-reason lines', () => {
    const base = { subject: 's', heading: 'h', greeting: 'g', paragraphs: [] };
    const { text } = renderBilingualEmail({
      category: 'admin',
      id: base,
      en: base,
      footerReason: { id: 'Alasan.', en: 'Reason.' },
    });
    expect(text.split('\n').slice(-2)).toEqual(['Alasan.', 'Reason.']);
  });
});

describe('escapeMarkdown', () => {
  const HOSTILE = '[x](https://evil.example) **b** *i*';

  it('makes data render as literal text, in html and in plain text', () => {
    const { html, text } = spec([
      `Halo ${escapeMarkdown(HOSTILE)} dan **tebal**`,
    ]);
    expect(html).not.toContain('<a ');
    expect(html).not.toContain('evil.example"');
    expect(html).toContain('<strong>tebal</strong>');
    expect(html).not.toContain('<strong>b</strong>');
    expect(html).not.toContain('<em>');
    expect(html).toContain('[x](https://evil.example) **b** *i*');
    expect(text).toContain(`Halo ${HOSTILE} dan tebal`);
  });

  it('keeps a backslash in data literal', () => {
    const { html } = spec([`a ${escapeMarkdown('C:\\*x*\\')}`]);
    expect(html).toContain('C:\\*x*\\');
    expect(html).not.toContain('<em>');
  });

  it('round-trips through stripEmphasis', () => {
    expect(stripEmphasis(escapeMarkdown(HOSTILE))).toBe(HOSTILE);
  });

  it('is applied to teammate and inviter names in the group-invite emails', () => {
    for (const locale of ['id', 'en'] as const) {
      const invited = studentEmailCopy.groupInviteReceived(locale, {
        inviterName: HOSTILE,
        date: '2026-09-16',
        startTime: '09:00',
        endTime: '10:00',
        location: HOSTILE,
        acceptUrl: null,
        declineUrl: null,
      });
      const responded = studentEmailCopy.groupInviteResponded(locale, {
        teammateName: HOSTILE,
        accepted: true,
        date: '2026-09-16',
        url: null,
      });
      for (const email of [invited, responded]) {
        const { html } = renderBilingualEmail({
          category: 'bimbingan',
          id: email,
          en: email,
        });
        expect(html).not.toContain('<a ');
        expect(html).not.toContain('<em>');
        expect(html).not.toMatch(/<strong>b<\/strong>/);
        expect(html).toContain('[x](https://evil.example)');
      }
    }
  });
});

describe('plainNote', () => {
  it('drops the note editor markers but keeps lines and list numbers', () => {
    expect(plainNote('1. **Bab I** *rapikan*\n- ~~hapus~~ tabel')).toBe(
      '1. Bab I rapikan\n- hapus tabel',
    );
  });

  it('feeds the session-review email as plain, escaped text', () => {
    const { html, text } = renderBilingualEmail({
      category: 'bimbingan',
      ...(['id', 'en'] as const).reduce(
        (acc, locale) => ({
          ...acc,
          [locale]: studentEmailCopy.reviewed(locale, {
            name: 'Ani',
            date: '2026-11-02',
            status: 'Perlu Revisi',
            dosenNotes: '**Penting**\n<b>x</b>',
            url: null,
          }),
        }),
        {} as { id: EmailSpec; en: EmailSpec },
      ),
    });
    expect(html).toContain('Penting<br>&lt;b&gt;x&lt;/b&gt;');
    expect(html).not.toContain('**');
    expect(text).toContain('Penting');
    expect(text).not.toContain('**Penting**');
  });
});
