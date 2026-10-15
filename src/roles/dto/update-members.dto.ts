import { IsArray, IsString } from 'class-validator';

// Full-replace: every AdminUser id listed here ends up assigned to this
// role; current members left out of the list are unassigned (roleId set to
// null), not deleted.
export class UpdateMembersDto {
  @IsArray()
  @IsString({ each: true })
  adminUserIds: string[];
}
