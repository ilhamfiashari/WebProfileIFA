import { flagLoginAnomalies } from './login-anomaly';

const CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36';
const FIREFOX =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.0; rv:120.0) Gecko/20100101 Firefox/120.0';

const event = (
  type: string,
  userAgent: string,
  city: string | null = null,
  countryCode: string | null = null,
) => ({ type, userAgent, city, countryCode });

describe('flagLoginAnomalies', () => {
  it('flags a later login from a new device and location', () => {
    const [first, second] = flagLoginAnomalies([
      event('login_success', CHROME, 'Jakarta', 'ID'),
      event('login_success', FIREFOX, 'Medan', 'ID'),
    ]);
    expect(first).toMatchObject({ isFirstLogin: true, newDevice: true });
    expect(second).toMatchObject({
      isFirstLogin: false,
      newDevice: true,
      newLocation: true,
    });
  });

  it('only successful logins make a device or place known', () => {
    const flagged = flagLoginAnomalies([
      event('login_success', CHROME, 'Jakarta', 'ID'),
      event('login_failed', FIREFOX, 'Medan', 'ID'),
      event('mfa_failed', FIREFOX, 'Medan', 'ID'),
      event('login_success', FIREFOX, 'Medan', 'ID'),
    ]);
    expect(flagged[3]).toMatchObject({ newDevice: true, newLocation: true });
  });

  it('a device seen on an earlier successful login is not new', () => {
    const flagged = flagLoginAnomalies([
      event('login_success', CHROME, 'Jakarta', 'ID'),
      event('login_success', CHROME, 'Jakarta', 'ID'),
    ]);
    expect(flagged[1]).toMatchObject({ newDevice: false, newLocation: false });
  });
});
