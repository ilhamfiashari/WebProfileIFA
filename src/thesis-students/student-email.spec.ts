import { renderEmail, stripEmphasis } from './student-email';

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
    expect(stripEmphasis('**a** *b* [c](https://d.id)')).toBe('a b c (https://d.id)');
  });
});
