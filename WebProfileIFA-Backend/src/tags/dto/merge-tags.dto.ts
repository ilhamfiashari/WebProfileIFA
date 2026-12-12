import { ArrayMinSize, IsArray, IsString } from 'class-validator';

export class MergeTagsDto {
  @IsString()
  targetId: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  sourceIds: string[];
}
