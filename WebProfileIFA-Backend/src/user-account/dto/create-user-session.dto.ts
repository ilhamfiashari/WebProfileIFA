import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateUserSessionDto {
  // The browser's own User-Agent, forwarded by the Next.js server (its own
  // fetch UA would describe Node, not the device being listed).
  @IsOptional()
  @IsString()
  @MaxLength(300)
  userAgent?: string;
}
