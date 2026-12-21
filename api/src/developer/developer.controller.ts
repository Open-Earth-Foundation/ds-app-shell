import {
  Body,
  type CanActivate,
  Controller,
  Delete,
  type ExecutionContext,
  ForbiddenException,
  Get,
  Header,
  Headers,
  HttpCode,
  Injectable,
  Param,
  Patch,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import type { Request } from 'express';
import { AdminGuard } from '../auth/admin.guard.js';
import type { ShellUser } from '../auth/shell-user.js';
import { NotViewingGuard } from '../me/not-viewing.guard.js';
import { DeveloperService } from './developer.service.js';
import {
  type ApproveRequest,
  approveRequestSchema,
  type ChangeApp,
  changeAppSchema,
  clientIdSchema,
  type DeclineRequest,
  declineRequestSchema,
  type DeveloperOverview,
  type PublishApp,
  publishAppSchema,
  type PublishRequestResponse,
  type RegisterApp,
  registerAppSchema,
  requestIdSchema,
  type ReviewQueue,
  type TakeDown,
  takeDownSchema,
} from './developer.types.js';
import type { IdentityClient } from './identity-developer.client.js';

/** From the shell only: a registered app's token can't manage apps. */
@Injectable()
export class ShellClientGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: ShellUser | null }>();
    if (!request.user) throw new UnauthorizedException();
    if (!request.user.shellClient)
      throw new ForbiddenException('Only the shell can do this, not an app.');
    return true;
  }
}

/**
 * Self-service apps: a signed-in developer's own apps, and the Tech Team's
 * review of the ones asking to be on the home. Changes are refused while an
 * OEF admin views as someone (read only).
 */
@Controller('developer')
@UseGuards(ShellClientGuard)
export class DeveloperController {
  constructor(private readonly developer: DeveloperService) {}

  /** The caller's apps, each with its sign-in and its way to the home. */
  @Get('apps')
  async overview(
    @CurrentUser() user: ShellUser,
    @Headers('authorization') authorization?: string,
  ): Promise<{ data: DeveloperOverview }> {
    return { data: await this.developer.overview(user, authorization) };
  }

  /** Registers an app's sign-in, in testing. The secret is in this answer only. */
  @UseGuards(NotViewingGuard)
  @Post('apps')
  @Header('Cache-Control', 'no-store')
  async register(
    @Body({ schema: registerAppSchema }) body: RegisterApp,
    @Headers('authorization') authorization?: string,
  ): Promise<{ data: IdentityClient & { secret: string } }> {
    return { data: await this.developer.register(authorization, body) };
  }

  @UseGuards(NotViewingGuard)
  @Patch('apps/:clientId')
  async change(
    @Param('clientId', { schema: clientIdSchema }) clientId: string,
    @Body({ schema: changeAppSchema }) body: ChangeApp,
    @Headers('authorization') authorization?: string,
  ): Promise<{ data: IdentityClient }> {
    return {
      data: await this.developer.change(authorization, clientId, body),
    };
  }

  @UseGuards(NotViewingGuard)
  @Post('apps/:clientId/secret')
  @Header('Cache-Control', 'no-store')
  async newSecret(
    @Param('clientId', { schema: clientIdSchema }) clientId: string,
    @Headers('authorization') authorization?: string,
  ): Promise<{ data: { clientId: string; secret: string } }> {
    return { data: await this.developer.newSecret(authorization, clientId) };
  }

  @UseGuards(NotViewingGuard)
  @Delete('apps/:clientId')
  @HttpCode(204)
  async remove(
    @Param('clientId', { schema: clientIdSchema }) clientId: string,
    @Headers('authorization') authorization?: string,
  ): Promise<void> {
    await this.developer.remove(authorization, clientId);
  }

  /** On the home at once for an approved developer; otherwise a request to the Tech Team. */
  @UseGuards(NotViewingGuard)
  @Post('apps/:clientId/publish')
  async publish(
    @CurrentUser() user: ShellUser,
    @Param('clientId', { schema: clientIdSchema }) clientId: string,
    @Body({ schema: publishAppSchema }) body: PublishApp,
    @Headers('authorization') authorization?: string,
  ): Promise<{
    data: { published: boolean; request: PublishRequestResponse };
  }> {
    return {
      data: await this.developer.publish(user, authorization, clientId, body),
    };
  }

  /** What the Tech Team reviews. OEF admins. */
  @UseGuards(AdminGuard)
  @Get('requests')
  async queue(): Promise<{ data: ReviewQueue }> {
    return { data: await this.developer.queue() };
  }

  @UseGuards(AdminGuard, NotViewingGuard)
  @Post('requests/:id/approve')
  async approve(
    @CurrentUser() user: ShellUser,
    @Param('id', { schema: requestIdSchema }) id: string,
    @Body({ schema: approveRequestSchema }) body: ApproveRequest,
    @Headers('authorization') authorization?: string,
  ): Promise<{ data: PublishRequestResponse }> {
    return {
      data: await this.developer.approve(user, authorization, id, body.stage),
    };
  }

  @UseGuards(AdminGuard, NotViewingGuard)
  @Post('requests/:id/decline')
  async decline(
    @CurrentUser() user: ShellUser,
    @Param('id', { schema: requestIdSchema }) id: string,
    @Body({ schema: declineRequestSchema }) body: DeclineRequest,
    @Headers('authorization') authorization?: string,
  ): Promise<{ data: PublishRequestResponse }> {
    return {
      data: await this.developer.decline(user, authorization, id, body.reason),
    };
  }

  @UseGuards(AdminGuard, NotViewingGuard)
  @Post('requests/:id/take-down')
  async takeDown(
    @CurrentUser() user: ShellUser,
    @Param('id', { schema: requestIdSchema }) id: string,
    @Body({ schema: takeDownSchema }) body: TakeDown,
    @Headers('authorization') authorization?: string,
  ): Promise<{ data: PublishRequestResponse }> {
    return {
      data: await this.developer.takeDown(user, authorization, id, body.reason),
    };
  }
}
