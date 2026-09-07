import { Module } from '@nestjs/common';
import { ThesisStudentsModule } from '../thesis-students/thesis-students.module';
import { PlagiarismChecksController } from './plagiarism-checks.controller';
import { PlagiarismChecksService } from './plagiarism-checks.service';

@Module({
  imports: [ThesisStudentsModule],
  controllers: [PlagiarismChecksController],
  providers: [PlagiarismChecksService],
})
export class PlagiarismChecksModule {}
