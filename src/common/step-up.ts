import { ForbiddenException } from '@nestjs/common';

/**
 * A sensitive change needs a recent "step-up": the account password
 * (`passphrase`, or `passphrase_setup` for a student who has none yet) plus,
 * when MFA is on, a fresh MFA check (`mfa`). Each half has its own window.
 */
export type StepUpNeed = 'passphrase' | 'passphrase_setup' | 'mfa';

/**
 * Which halves currently hold. `mfa` is also true when MFA is off, because
 * there is nothing to verify then; `satisfied` is the only flag to gate on.
 */
export type StepUpStatus = {
  passphrase: boolean;
  mfa: boolean;
  satisfied: boolean;
};

export function stepUpStatus(
  halves: { passphraseStepUpUntil: Date | null; stepUpUntil: Date | null },
  mfaOn: boolean,
  now: number = Date.now(),
): StepUpStatus {
  const passphrase =
    halves.passphraseStepUpUntil != null &&
    halves.passphraseStepUpUntil.getTime() > now;
  const mfa =
    !mfaOn ||
    (halves.stepUpUntil != null && halves.stepUpUntil.getTime() > now);
  return { passphrase, mfa, satisfied: passphrase && mfa };
}

export function stepUpRequired(need: StepUpNeed[]): ForbiddenException {
  return new ForbiddenException({
    message: 'Verify again to change this setting.',
    code: 'STEP_UP_REQUIRED',
    need,
  });
}
