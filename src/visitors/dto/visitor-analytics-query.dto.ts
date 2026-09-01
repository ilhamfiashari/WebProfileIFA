import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class VisitorAnalyticsQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(7)
  @Max(90)
  days = 30;

  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(100)
  limit = 25;
}
