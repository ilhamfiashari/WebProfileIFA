import { Module } from '@nestjs/common';
import { UserAccountModule } from '../user-account/user-account.module';
import { SiteUsersController } from './site-users.controller';
import { SiteUsersService } from './site-users.service';

@Module({
  imports: [UserAccountModule],
  controllers: [SiteUsersController],
  providers: [SiteUsersService],
})
export class SiteUsersModule {}
