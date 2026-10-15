import { Type } from 'class-transformer';
import { IsArray, ValidateNested } from 'class-validator';
import { ModulePermissionItemDto } from './module-permission-item.dto';

// Full-replace: rows for moduleKeys left out of this list are deleted.
export class UpdateModulePermissionsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ModulePermissionItemDto)
  permissions: ModulePermissionItemDto[];
}
