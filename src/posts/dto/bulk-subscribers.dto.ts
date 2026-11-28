import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsString,
} from 'class-validator';

export class BulkSubscribersDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @IsString({ each: true })
  ids: string[];

  @IsIn(['activate', 'unsubscribe', 'delete'])
  action: 'activate' | 'unsubscribe' | 'delete';
}
