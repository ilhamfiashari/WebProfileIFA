import { ArrayMaxSize, ArrayUnique, IsArray, IsIn } from 'class-validator';
import { MAIN_MENU_KEYS } from '../menu-keys';

export class UpdateMenuOrderDto {
  @IsArray()
  @ArrayMaxSize(MAIN_MENU_KEYS.length)
  @ArrayUnique()
  @IsIn(MAIN_MENU_KEYS, { each: true })
  order: string[];
}
