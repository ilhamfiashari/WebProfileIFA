import { IsIn } from 'class-validator';
import { CODE_THEMES } from '../code-themes';

export class UpdateCodeThemeDto {
  @IsIn(CODE_THEMES)
  theme: string;
}
