import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { THESIS_PROGRESS_STATUSES } from './review-thesis-progress.dto';

// Same status vocabulary as progress/plagiarism-check reviews — reused
// directly rather than duplicated, so the three review workflows can never
// drift into different wording.
export class ReviewThesisDocumentDto {
  @IsIn(THESIS_PROGRESS_STATUSES)
  status: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  dosenNotes?: string;
}
