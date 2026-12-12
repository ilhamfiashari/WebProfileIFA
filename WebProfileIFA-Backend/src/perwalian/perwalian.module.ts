import { Module } from '@nestjs/common';
import { ThesisStudentsModule } from '../thesis-students/thesis-students.module';
import { PerwalianController } from './perwalian.controller';
import { PerwalianIssuesService } from './perwalian-issues.service';
import { PerwalianService } from './perwalian.service';

@Module({
  imports: [ThesisStudentsModule],
  controllers: [PerwalianController],
  providers: [PerwalianService, PerwalianIssuesService],
})
export class PerwalianModule {}
