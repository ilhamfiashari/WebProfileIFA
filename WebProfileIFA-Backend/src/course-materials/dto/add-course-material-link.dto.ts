import { IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';

export class AddCourseMaterialLinkDto {
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2048)
  url: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;
}
