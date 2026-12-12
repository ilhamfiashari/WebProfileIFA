import { IsBoolean } from 'class-validator';

export class UpdateAccessibilityEnabledDto {
  @IsBoolean()
  enabled: boolean;
}
