import {
  EMAIL_CATEGORIES,
  emailButton,
  emailCallout,
  emailCodeBox,
  emailDetails,
  emailHtml,
} from './email-layout';

const parts = {
  title: 'Judul',
  category: 'security' as const,
  heading: 'Login dari perangkat baru',
  subheading: 'Sign-in from a new device',
  body: '<p>Isi</p>',
  footer: 'Footer',
};

describe('email layout', () => {
  it('header contains the logo URL, "Ilham Firman Ashari", "Teknik Informatika", "Institut Teknologi Sumatera"', () => {
    const html = emailHtml(parts);
    expect(html).toContain(
      'https://ilhamfirmanashari.my.id/images/logo-square.png',
    );
    expect(html).toContain('Ilham Firman Ashari');
    expect(html).toContain('Teknik Informatika');
    expect(html).toContain('Institut Teknologi Sumatera');
    expect(html).toContain('lang="id"');
    expect(html).toContain('linear-gradient(90deg,#06b6d4,#14b8a6,#7c3aed)');
  });

  it('wraps heading, subheading, body and footer', () => {
    const html = emailHtml(parts);
    expect(html).toContain('<h1');
    expect(html).toContain('Login dari perangkat baru');
    expect(html).toContain('Sign-in from a new device');
    expect(html).toContain('<p>Isi</p>');
    expect(html).toContain('Footer');
    expect(html).toContain('<title>Judul</title>');
  });

  it('escapes HTML in data values', () => {
    const panel = emailDetails([
      ['Perangkat', 'Device', '<script>alert(1)</script>'],
    ]);
    expect(panel).toContain('&lt;script&gt;');
    expect(panel).not.toContain('<script>');
    expect(emailDetails([['Catatan', 'Note', 'baris 1\nbaris 2']])).toContain(
      'baris 1<br>baris 2',
    );
    const code = emailCodeBox('<b>1</b>');
    expect(code).toContain('&lt;b&gt;1&lt;/b&gt;');
    const button = emailButton('Buka', 'https://a.id/x?a=1&b="2"');
    expect(button).toContain('href="https://a.id/x?a=1&amp;b=&quot;2&quot;"');
  });

  it('eyebrow shows "Peringatan keamanan · Security alert" for category security', () => {
    const html = emailHtml(parts);
    expect(html).toContain('Peringatan keamanan · Security alert');
    expect(html).toContain('#e11d48');
  });

  it('defines an eyebrow for every category', () => {
    expect(Object.keys(EMAIL_CATEGORIES).sort()).toEqual(
      [
        'admin',
        'announcement',
        'bimbingan',
        'code',
        'perwalian',
        'security',
      ].sort(),
    );
    expect(EMAIL_CATEGORIES.code).toEqual({
      id: 'Kode verifikasi',
      en: 'Verification code',
      color: '#4f46e5',
    });
  });

  it('no <script>, no external CSS, only the one logo <img>', () => {
    const html = emailHtml({
      ...parts,
      body: emailDetails([['Waktu', 'Time', 'x']]) + emailCallout('a', 'b'),
    });
    expect(html).not.toMatch(/<script|<link |<style|@import/i);
    expect(html.match(/<img /g)).toHaveLength(1);
    expect(html).toContain('role="presentation"');
  });

  it('details show the Indonesian label with the English label under it, and the English value only when it differs', () => {
    const panel = emailDetails([
      ['Waktu', 'Time', '08.14', '08.14'],
      ['Status', 'Status', 'Perlu revisi', 'Needs revision'],
    ]);
    expect(panel).toContain('Waktu<br>');
    expect(panel).toContain('Time');
    expect(panel.match(/Needs revision/g)).toHaveLength(1);
    expect(panel.match(/08\.14/g)).toHaveLength(1);
    expect(emailDetails([])).toBe('');
  });

  it('leaves out the English label when it only repeats the Indonesian one', () => {
    const panel = emailDetails([
      ['NIM', 'NIM', '12345'],
      ['Waktu', 'Time', '08.14'],
    ]);
    expect(panel.match(/NIM/g)).toHaveLength(1);
    expect(panel).toContain('Time');
  });

  it('callout pairs the Indonesian text with an italic English twin', () => {
    const html = emailCallout('<strong>Jika bukan Anda</strong>', 'If not you');
    expect(html).toContain('<strong>Jika bukan Anda</strong>');
    expect(html).toContain('If not you');
    expect(html).toContain('font-style:italic');
  });

  it('code box shows the code once without inserted spaces', () => {
    const html = emailCodeBox('482913');
    expect(html.match(/482913/g)).toHaveLength(1);
    expect(html).toContain('letter-spacing');
  });
});
