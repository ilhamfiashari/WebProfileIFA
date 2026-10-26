import { IsString, Matches, MaxLength } from 'class-validator';

export class AddExtraBookingDto {
  // YYYY-MM-DD of the session the student is being added to.
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date: string;

  @IsString()
  @MaxLength(30)
  nim: string;
}
