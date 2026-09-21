import { Module } from '@nestjs/common';
import { ThesisStudentsModule } from '../thesis-students/thesis-students.module';
import { PerwalianController } from './perwalian.controller';
import { PerwalianService } from './perwalian.service';

@Module({
  imports: [ThesisStudentsModule],
  controllers: [PerwalianController],
  providers: [PerwalianService],
})
export class PerwalianModule {}
