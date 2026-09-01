import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateCourseMaterialDto {
  @IsString()
  courseId: string;

  @IsInt()
  @Min(1)
  @Max(50)
  meetingNumber: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  phase?: string;

  @IsString()
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  overview?: string;

  @IsOptional()
  @IsString()
  @MaxLength(12000)
  objectives?: string;

  @IsOptional()
  @IsString()
  @MaxLength(12000)
  topics?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  activity?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  deliverable?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  assessment?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  readingScope?: string;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  references?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  @Matches(/^(https:\/\/|\/(?!\/))/, {
    message: 'materialUrl must use https:// or start with /',
  })
  materialUrl?: string;

  @IsOptional()
  @IsDateString()
  releaseAt?: string;

  @IsOptional()
  @IsBoolean()
  published?: boolean;
}
