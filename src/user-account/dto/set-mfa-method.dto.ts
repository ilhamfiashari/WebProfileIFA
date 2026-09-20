import { IsIn } from 'class-validator';
import { MFA_METHODS, type MfaMethod } from '../user-account.constants';

export class SetMfaMethodDto {
  @IsIn(MFA_METHODS)
  method: MfaMethod;
}
