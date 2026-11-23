import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Put,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UpdateUploadRuleDto } from './dto/update-upload-rule.dto';
import { UpdateUploadRuleRolesDto } from './dto/update-upload-rule-roles.dto';
import { UploadRulesService } from './upload-rules.service';

@UseGuards(JwtAuthGuard)
@Controller('upload-rules')
export class UploadRulesController {
  constructor(private readonly uploadRulesService: UploadRulesService) {}

  @Get()
  findAll() {
    return this.uploadRulesService.findAll();
  }

  @Patch(':key')
  update(@Param('key') key: string, @Body() dto: UpdateUploadRuleDto) {
    return this.uploadRulesService.update(key, dto);
  }

  @Put(':key/roles')
  updateRoles(
    @Param('key') key: string,
    @Body() dto: UpdateUploadRuleRolesDto,
  ) {
    return this.uploadRulesService.updateRoles(key, dto);
  }
}
