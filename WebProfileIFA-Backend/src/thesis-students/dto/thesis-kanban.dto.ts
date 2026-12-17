import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export const KANBAN_COLUMNS = [
  'backlog',
  'in_progress',
  'review',
  'revision',
  'done',
] as const;
export type KanbanColumn = (typeof KANBAN_COLUMNS)[number];

export const KANBAN_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export type KanbanPriority = (typeof KANBAN_PRIORITIES)[number];

export const KANBAN_LABEL_COLORS = [
  'slate',
  'blue',
  'emerald',
  'amber',
  'rose',
  'violet',
  'cyan',
] as const;
export type KanbanLabelColor = (typeof KANBAN_LABEL_COLORS)[number];

export const KANBAN_ATTACHMENT_SOURCES = [
  'link',
  'thesis_document',
  'thesis_progress',
] as const;
export type KanbanAttachmentSource = (typeof KANBAN_ATTACHMENT_SOURCES)[number];

export class KanbanLabelDto {
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  text!: string;

  @IsString()
  @IsIn(KANBAN_LABEL_COLORS)
  color!: KanbanLabelColor;
}

export class KanbanAssigneeDto {
  @IsEmail()
  @MaxLength(160)
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  nim?: string | null;
}

export class CreateKanbanCardDto {
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string | null;

  @IsOptional()
  @IsString()
  @IsIn(KANBAN_COLUMNS)
  column?: KanbanColumn;

  @IsOptional()
  @IsString()
  @IsIn(KANBAN_PRIORITIES)
  priority?: KanbanPriority;

  @IsOptional()
  @IsString()
  @MaxLength(48)
  category?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => KanbanLabelDto)
  labels?: KanbanLabelDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => KanbanAssigneeDto)
  assignees?: KanbanAssigneeDto[];

  @IsOptional()
  @IsString()
  @MaxLength(40)
  dueDate?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  referenceLink?: string | null;
}

export class UpdateKanbanCardDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string | null;

  @IsOptional()
  @IsString()
  @IsIn(KANBAN_PRIORITIES)
  priority?: KanbanPriority;

  @IsOptional()
  @IsString()
  @MaxLength(48)
  category?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => KanbanLabelDto)
  labels?: KanbanLabelDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => KanbanAssigneeDto)
  assignees?: KanbanAssigneeDto[];

  @IsOptional()
  @IsString()
  @MaxLength(40)
  dueDate?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  referenceLink?: string | null;
}

export class MoveKanbanCardDto {
  @IsString()
  @IsIn(KANBAN_COLUMNS)
  column!: KanbanColumn;

  @IsInt()
  @Min(0)
  @Max(500)
  position!: number;
}

export class CreateKanbanChecklistItemDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;
}

export class UpdateKanbanChecklistItemDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsBoolean()
  done?: boolean;
}

export class CreateKanbanCommentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  body!: string;
}

export class InviteCapstoneMemberDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  studentId?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(160)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;
}

export class CreateKanbanAttachmentDto {
  @IsString()
  @IsIn(KANBAN_ATTACHMENT_SOURCES)
  sourceType!: KanbanAttachmentSource;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  sourceId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  url?: string;
}
