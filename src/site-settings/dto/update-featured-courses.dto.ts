import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsString,
  MaxLength,
} from 'class-validator';

export const MAX_FEATURED_COURSES = 3;

export class UpdateFeaturedCoursesDto {
  @IsArray()
  @ArrayMaxSize(MAX_FEATURED_COURSES)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  ids: string[];
}
