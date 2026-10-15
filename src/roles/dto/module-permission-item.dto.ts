import { IsBoolean, IsIn } from 'class-validator';
import { MODULE_KEYS } from '../module-keys';

export class ModulePermissionItemDto {
  @IsIn(MODULE_KEYS)
  moduleKey: string;

  @IsBoolean()
  canView: boolean;

  @IsBoolean()
  canEdit: boolean;
}
