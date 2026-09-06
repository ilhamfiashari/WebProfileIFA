import { IsEmail } from 'class-validator';

export class AcknowledgeAnnouncementDto {
  @IsEmail()
  email: string;
}
