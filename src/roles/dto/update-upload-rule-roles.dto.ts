import { IsArray, IsString } from 'class-validator';

// Full-replace, same semantics as UpdateMembersDto. The isSystem role is
// always implicitly allowed and is silently ignored if included here — see
// UploadRulesService.updateRoles.
export class UpdateUploadRuleRolesDto {
  @IsArray()
  @IsString({ each: true })
  roleIds: string[];
}
