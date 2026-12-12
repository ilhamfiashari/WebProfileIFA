import { IsOptional, IsString, MaxLength } from 'class-validator';

// Deliberately just a note: the deadline (grant time + 24h) is computed by the
// server, never taken from the request.
export class GrantLateFillDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}
