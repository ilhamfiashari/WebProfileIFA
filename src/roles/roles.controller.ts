import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesService } from './roles.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { UpdateMembersDto } from './dto/update-members.dto';
import { UpdateModulePermissionsDto } from './dto/update-module-permissions.dto';

@UseGuards(JwtAuthGuard)
@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  findAll() {
    return this.rolesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.rolesService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateRoleDto) {
    return this.rolesService.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateRoleDto) {
    return this.rolesService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.rolesService.remove(id);
  }

  @Put(':id/members')
  updateMembers(@Param('id') id: string, @Body() dto: UpdateMembersDto) {
    return this.rolesService.updateMembers(id, dto);
  }

  @Put(':id/module-permissions')
  updateModulePermissions(
    @Param('id') id: string,
    @Body() dto: UpdateModulePermissionsDto,
  ) {
    return this.rolesService.updateModulePermissions(id, dto);
  }
}
