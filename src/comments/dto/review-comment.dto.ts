import { IsIn } from 'class-validator';

export class ReviewCommentDto {
  // "Pending" lets the admin send an already-reviewed comment back to the
  // moderation queue (e.g. approved by mistake).
  @IsIn(['Approved', 'Spam', 'Pending'])
  status: 'Approved' | 'Spam' | 'Pending';
}
