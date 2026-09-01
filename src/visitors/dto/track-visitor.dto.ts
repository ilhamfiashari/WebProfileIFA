import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class TrackVisitorDto {
  @IsString()
  @MaxLength(500)
  @Matches(/^\/(?!\/)/, { message: 'path must be a relative website path' })
  path!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  referrer?: string;
}
