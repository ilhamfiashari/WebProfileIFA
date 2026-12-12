import { Module } from '@nestjs/common';
import { ThesisStudentsModule } from '../thesis-students/thesis-students.module';
import { PlagiarismChecksController } from './plagiarism-checks.controller';
import { PlagiarismChecksService } from './plagiarism-checks.service';
import { TurnitinCertificatePdfService } from './turnitin-certificate-pdf.service';

@Module({
  imports: [ThesisStudentsModule],
  controllers: [PlagiarismChecksController],
  providers: [PlagiarismChecksService, TurnitinCertificatePdfService],
})
export class PlagiarismChecksModule {}
