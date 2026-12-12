import { IsBoolean } from 'class-validator';

export class UpdateCommentsEnabledDto {
  @IsBoolean()
  enabled: boolean;
}
