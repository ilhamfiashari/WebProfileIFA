import { Module } from '@nestjs/common';
import { SiteUsersController } from './site-users.controller';
import { SiteUsersService } from './site-users.service';

@Module({
  controllers: [SiteUsersController],
  providers: [SiteUsersService],
})
export class SiteUsersModule {}
