import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class DecideRevisionRequestDto {
  @IsIn(['Disetujui', 'Ditolak'])
  decision: 'Disetujui' | 'Ditolak';

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  dosenNotes?: string;
}
