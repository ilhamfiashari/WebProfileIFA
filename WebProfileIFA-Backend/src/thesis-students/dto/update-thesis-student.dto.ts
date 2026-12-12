import { PartialType } from '@nestjs/mapped-types';
import { CreateThesisStudentDto } from './create-thesis-student.dto';

export class UpdateThesisStudentDto extends PartialType(
  CreateThesisStudentDto,
) {}
