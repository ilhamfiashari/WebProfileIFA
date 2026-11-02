import { buildCalendar, foldIcsLine, icsEscape } from './ics';

/** RFC 5545 unfolding: drop each CRLF that is followed by one space. */
const unfold = (folded: string) => folded.replace(/\r\n /g, '');

describe('icsEscape', () => {
  it('escapes backslash, semicolon, comma and newline', () => {
    expect(icsEscape('a,b;c\\d\nnext')).toBe(String.raw`a\,b\;c\\d\nnext`);
  });

  it('turns CR, LF and CRLF into a single escaped newline each', () => {
    expect(icsEscape('a\r\nb\rc\nd')).toBe('a\\nb\\nc\\nd');
  });

  it('treats NEL, LINE SEPARATOR and PARAGRAPH SEPARATOR as newlines', () => {
    expect(icsEscape('a\u0085b\u2028c\u2029d')).toBe('a\\nb\\nc\\nd');
  });

  it('strips other control characters', () => {
    expect(icsEscape('a\u0000b\u0007c\u001fd\u007fe')).toBe('abcde');
  });
});

describe('foldIcsLine', () => {
  const octets = (line: string) => Buffer.byteLength(line, 'utf8');

  it('leaves a short line alone', () => {
    expect(foldIcsLine('SUMMARY:Hi')).toBe('SUMMARY:Hi');
  });

  it('folds a 200-char line into lines of at most 75 octets that unfold to the original', () => {
    const line = `DESCRIPTION:${'x'.repeat(188)}`;
    expect(line).toHaveLength(200);
    const folded = foldIcsLine(line);
    const parts = folded.split('\r\n');
    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) expect(octets(part)).toBeLessThanOrEqual(75);
    for (const part of parts.slice(1)) expect(part.startsWith(' ')).toBe(true);
    expect(unfold(folded)).toBe(line);
  });

  it('never splits a multi-byte UTF-8 sequence (é, emoji)', () => {
    const line = `SUMMARY:${'é'.repeat(60)}${'😀'.repeat(30)}${'é'.repeat(7)}`;
    const folded = foldIcsLine(line);
    const parts = folded.split('\r\n');
    for (const part of parts) {
      expect(octets(part)).toBeLessThanOrEqual(75);
      // A split sequence would decode to U+FFFD.
      expect(part).not.toContain('�');
    }
    expect(unfold(folded)).toBe(line);
  });
});

describe('buildCalendar', () => {
  const event = {
    uid: 'abc-20261102@ilhamfirmanashari.my.id',
    start: new Date('2026-11-02T01:00:00.000Z'),
    end: new Date('2026-11-02T02:30:00.000Z'),
    summary: 'Bimbingan, Capstone',
    location: 'Ruang; 1',
    description: 'Line1\nLine2',
    alarmMinutes: 30,
  };

  it('wraps events in a CRLF-terminated VCALENDAR with the fixed headers', () => {
    const ics = buildCalendar([event], 'Jadwal Ilham Firman Ashari');
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('VERSION:2.0\r\n');
    expect(ics).toContain('PRODID:-//ilhamfirmanashari.my.id//Jadwal//ID\r\n');
    expect(ics).toContain('CALSCALE:GREGORIAN\r\n');
    expect(ics).toContain('METHOD:PUBLISH\r\n');
    expect(ics).toContain('X-WR-CALNAME:Jadwal Ilham Firman Ashari\r\n');
    expect(ics).toContain('X-WR-TIMEZONE:Asia/Jakarta\r\n');
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  });

  it('writes UTC DTSTART/DTEND/DTSTAMP, escaped text and a 30-minute alarm', () => {
    const ics = buildCalendar([event], 'Cal');
    expect(ics).toContain(`UID:${event.uid}\r\n`);
    expect(ics).toContain('DTSTART:20261102T010000Z\r\n');
    expect(ics).toContain('DTEND:20261102T023000Z\r\n');
    expect(ics).toMatch(/DTSTAMP:\d{8}T\d{6}Z\r\n/);
    expect(ics).toContain('SUMMARY:Bimbingan\\, Capstone\r\n');
    expect(ics).toContain('LOCATION:Ruang\\\u003b 1\r\n');
    expect(ics).toContain('DESCRIPTION:Line1\\nLine2\r\n');
    expect(ics).toContain('BEGIN:VALARM\r\n');
    expect(ics).toContain('ACTION:DISPLAY\r\n');
    expect(ics).toContain('TRIGGER:-PT30M\r\n');
    expect(ics).toContain('DESCRIPTION:Bimbingan\\, Capstone\r\n');
  });

  it('omits LOCATION, DESCRIPTION and VALARM when not given', () => {
    const ics = buildCalendar(
      [{ uid: 'u', start: event.start, end: event.end, summary: 'S' }],
      'Cal',
    );
    expect(ics).not.toContain('LOCATION');
    expect(ics).not.toContain('DESCRIPTION');
    expect(ics).not.toContain('VALARM');
  });

  it('keeps every physical line within 75 octets', () => {
    const ics = buildCalendar(
      [{ ...event, summary: 'é'.repeat(200), description: 'x'.repeat(500) }],
      'Cal',
    );
    for (const line of ics.split('\r\n'))
      expect(Buffer.byteLength(line, 'utf8')).toBeLessThanOrEqual(75);
  });
});
