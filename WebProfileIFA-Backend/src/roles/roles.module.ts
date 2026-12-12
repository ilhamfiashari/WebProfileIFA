import { Module } from '@nestjs/common';
import { RolesService } from './roles.service';
import { RolesController } from './roles.controller';
import { AdminUsersController } from './admin-users.controller';
import { UploadRulesService } from './upload-rules.service';
import { UploadRulesController } from './upload-rules.controller';

@Module({
  controllers: [RolesController, AdminUsersController, UploadRulesController],
  providers: [RolesService, UploadRulesService],
})
export class RolesModule {}
