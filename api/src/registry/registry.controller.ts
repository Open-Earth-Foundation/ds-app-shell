import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { AdminGuard } from '../auth/admin.guard.ts';
import type { ShellUser } from '../auth/shell-user.ts';
import { NotViewingGuard } from '../me/not-viewing.guard.ts';
import { RegistryService } from './registry.service.ts';
import {
  type AppResponse,
  appIdSchema,
  type InstallApp,
  installAppSchema,
  type UpdateApp,
  updateAppSchema,
} from './registry.types.ts';

/**
 * The App Registry. Reading is public: it is the catalogue the landing page
 * and every app's menu show. Changing it is for OEF admins, and not while
 * they view as someone (read only).
 */
@Controller('apps')
export class RegistryController {
  constructor(private readonly registry: RegistryService) {}

  @Public()
  @Get()
  async list(): Promise<{ data: AppResponse[] }> {
    return { data: await this.registry.list() };
  }

  @Public()
  @Get(':id')
  async get(
    @Param('id', { schema: appIdSchema }) id: string,
  ): Promise<{ data: AppResponse }> {
    return { data: await this.registry.get(id) };
  }

  /** Installs an app from its manifest URL (…/.well-known/ds-app.json). */
  @UseGuards(AdminGuard, NotViewingGuard)
  @Post()
  async install(
    @Body({ schema: installAppSchema }) body: InstallApp,
    @CurrentUser() user: ShellUser,
  ): Promise<{ data: AppResponse }> {
    return {
      data: await this.registry.install(body.manifestUrl, user.sub, body.stage),
    };
  }

  @UseGuards(AdminGuard, NotViewingGuard)
  @Patch(':id')
  async update(
    @Param('id', { schema: appIdSchema }) id: string,
    @Body({ schema: updateAppSchema }) body: UpdateApp,
  ): Promise<{ data: AppResponse }> {
    return { data: await this.registry.update(id, body) };
  }

  @UseGuards(AdminGuard, NotViewingGuard)
  @Delete(':id')
  @HttpCode(204)
  async remove(
    @Param('id', { schema: appIdSchema }) id: string,
  ): Promise<void> {
    await this.registry.removeInstalled(id);
  }
}
