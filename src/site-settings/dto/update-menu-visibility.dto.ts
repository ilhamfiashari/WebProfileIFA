import { IsBoolean, IsIn } from 'class-validator';
import { MENU_KEYS } from '../menu-keys';

export class UpdateMenuVisibilityDto {
  @IsIn(MENU_KEYS)
  key: string;

  @IsBoolean()
  visible: boolean;
}
