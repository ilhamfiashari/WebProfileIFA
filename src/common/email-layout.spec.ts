import {
  emailButton,
  emailCodeBox,
  emailDetails,
  emailHtml,
} from './email-layout';

describe('email layout', () => {
  it('wraps the content in one card with the logo, the title and the footer', () => {
    const html = emailHtml({ heading: 'Judul', body: '<p>Isi</p>' });
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('<h1');
    expect(html).toContain('Judul');
    expect(html).toContain('<p>Isi</p>');
    expect(html).toContain('/images/logo.png');
    expect(html).toContain('ilhamfirmanashari.my.id');
    expect(html).toContain('max-width:560px');
  });

  it('uses tables and inline styles only, with no script or remote stylesheet', () => {
    const html = emailHtml({ heading: 'h', body: 'b' });
    expect(html).not.toMatch(/<script|<link |@import/i);
    expect(html).toContain('role="presentation"');
  });

  it('takes the page title from the heading without its markup', () => {
    expect(emailHtml({ heading: 'A <b>B</b>', body: '' })).toContain(
      '<title>A B</title>',
    );
  });

  it('builds the code box, the button and the details panel from the parts it is given', () => {
    expect(emailCodeBox('123456')).toContain('123456');
    expect(emailButton('Buka', 'https://a.id/x')).toContain(
      'href="https://a.id/x"',
    );
    const panel = emailDetails([['Tanggal', '1 Nov']]);
    expect(panel).toContain('Tanggal');
    expect(panel).toContain('1 Nov');
    expect(emailDetails([])).toBe('');
  });
});
