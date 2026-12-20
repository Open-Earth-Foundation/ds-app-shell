import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { AdminGuard } from '../auth/admin.guard.js';
import type { ShellUser } from '../auth/shell-user.js';
import {
  type MeResponse,
  type PersonResponse,
  type StartViewAs,
  startViewAsSchema,
  type ViewingAs,
} from './me.types.js';
import { ViewAsService } from './view-as.service.js';

export type { MeResponse } from './me.types.js';

@Controller()
export class MeController {
  constructor(private readonly viewAs: ViewAsService) {}

  /**
   * The signed-in user, and the person an OEF admin is viewing as, if any.
   * The shell and every registered app call it. 401 without a valid token.
   */
  @Get('me')
  async me(
    @CurrentUser() user: ShellUser,
    @Headers('authorization') authorization?: string,
  ): Promise<{ data: MeResponse }> {
    return { data: await this.viewAs.me(user, authorization) };
  }

  /** Starts viewing Digital Service as someone, read only. OEF admins, from the shell. */
  @UseGuards(AdminGuard)
  @Post('me/view-as')
  async startViewAs(
    @CurrentUser() user: ShellUser,
    @Body({ schema: startViewAsSchema }) body: StartViewAs,
    @Headers('authorization') authorization?: string,
  ): Promise<{ data: ViewingAs }> {
    return { data: await this.viewAs.start(user, authorization, body.sub) };
  }

  /** Stops viewing as someone. From the shell; 204 even when there was nothing to stop. */
  @Delete('me/view-as')
  @HttpCode(204)
  async stopViewAs(@CurrentUser() user: ShellUser): Promise<void> {
    if (!user.shellClient)
      throw new ForbiddenException('Only the shell can do this, not an app.');
    await this.viewAs.stop(user);
  }

  /** Everyone who has used Digital Service. OEF admins, from the shell. */
  @UseGuards(AdminGuard)
  @Get('people')
  async people(): Promise<{ data: PersonResponse[] }> {
    return { data: await this.viewAs.list() };
  }
}
