import { IsEmail, IsUrl, Matches, MaxLength } from 'class-validator';

export class CreatePlagiarismCheckDto {
  // Validated for shape only. By the time this reaches the service it has
  // already been overwritten by the Next.js proxy with the caller's
  // verified Google session email — the same trust boundary used
  // throughout thesis-students' "me/*" routes.
  @IsEmail()
  @MaxLength(200)
  email: string;

  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2048)
  driveFolderLink: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  examDate: string;
}
