import { stepUpRequired, stepUpStatus } from './step-up';

describe('step-up helper', () => {
  const now = 1_000_000;
  const future = new Date(now + 60_000);
  const past = new Date(now - 1);

  it('needs both halves when MFA is on', () => {
    expect(
      stepUpStatus(
        { passphraseStepUpUntil: future, stepUpUntil: null },
        true,
        now,
      ),
    ).toEqual({ passphrase: true, mfa: false, satisfied: false });
    expect(
      stepUpStatus(
        { passphraseStepUpUntil: null, stepUpUntil: future },
        true,
        now,
      ),
    ).toEqual({ passphrase: false, mfa: true, satisfied: false });
    expect(
      stepUpStatus(
        { passphraseStepUpUntil: future, stepUpUntil: future },
        true,
        now,
      ),
    ).toEqual({ passphrase: true, mfa: true, satisfied: true });
  });

  it('needs only the passphrase half when MFA is off', () => {
    expect(
      stepUpStatus(
        { passphraseStepUpUntil: future, stepUpUntil: null },
        false,
        now,
      ).satisfied,
    ).toBe(true);
    expect(
      stepUpStatus(
        { passphraseStepUpUntil: null, stepUpUntil: future },
        false,
        now,
      ).satisfied,
    ).toBe(false);
  });

  it('treats a window that ends exactly now as expired', () => {
    expect(
      stepUpStatus(
        { passphraseStepUpUntil: new Date(now), stepUpUntil: past },
        true,
        now,
      ),
    ).toEqual({ passphrase: false, mfa: false, satisfied: false });
  });

  it('builds the 403 body with the missing halves', () => {
    const error = stepUpRequired(['passphrase', 'mfa']);
    expect(error.getStatus()).toBe(403);
    expect(error.getResponse()).toEqual({
      message: 'Verify again to change this setting.',
      code: 'STEP_UP_REQUIRED',
      need: ['passphrase', 'mfa'],
    });
  });
});
