import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { ShellClientGuard } from '../auth/shell-client.guard.ts';
import type { ShellUser } from '../auth/shell-user.ts';
import { NotViewingGuard } from '../me/not-viewing.guard.ts';
import { TeamService } from './team.service.ts';
import {
  type AddStageViewer,
  addStageViewerSchema,
  type ChangeAssignment,
  changeAssignmentSchema,
  type CityTeam,
  idSchema,
  type InviteToCity,
  inviteToCitySchema,
  type InviteToOrganisation,
  inviteToOrganisationSchema,
  type Member,
  type OrganisationTeam,
  type PendingInvitation,
  type TeamOverview,
} from './team.types.ts';

/**
 * Teams and roles (the MVP proposal for roles, permissions and stages). From
 * the shell only. Anyone signed in may call it: what they see and may change
 * follows from their roles, checked here on every call. A city or organisation
 * that isn't theirs answers 404. Changes are refused while an OEF admin views
 * as someone (read only).
 */
@Controller('team')
@UseGuards(ShellClientGuard)
export class TeamController {
  constructor(private readonly team: TeamService) {}

  /** The caller's roles, and the cities and organisations they manage. */
  @Get()
  async overview(
    @CurrentUser() user: ShellUser,
    @Headers('authorization') authorization?: string,
  ): Promise<{ data: TeamOverview }> {
    return { data: await this.team.overview(user, authorization) };
  }

  @Get('cities/:id')
  async city(
    @CurrentUser() user: ShellUser,
    @Param('id', { schema: idSchema }) id: string,
    @Headers('authorization') authorization?: string,
  ): Promise<{ data: CityTeam }> {
    return { data: await this.team.city(user, authorization, id) };
  }

  @UseGuards(NotViewingGuard)
  @Post('cities/:id/invitations')
  async inviteToCity(
    @CurrentUser() user: ShellUser,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: inviteToCitySchema }) body: InviteToCity,
    @Headers('authorization') authorization?: string,
  ): Promise<{ data: PendingInvitation }> {
    return { data: await this.team.inviteToCity(user, authorization, id, body) };
  }

  /** A City Manager lets a Support Group Manager of the city's networks see its stages. */
  @UseGuards(NotViewingGuard)
  @Post('cities/:id/stage-viewers')
  @HttpCode(204)
  async addStageViewer(
    @CurrentUser() user: ShellUser,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: addStageViewerSchema }) body: AddStageViewer,
    @Headers('authorization') authorization?: string,
  ): Promise<void> {
    await this.team.addStageViewer(user, authorization, id, body.sub);
  }

  @UseGuards(NotViewingGuard)
  @Delete('cities/:id/stage-viewers/:sub')
  @HttpCode(204)
  async removeStageViewer(
    @CurrentUser() user: ShellUser,
    @Param('id', { schema: idSchema }) id: string,
    @Param('sub') sub: string,
    @Headers('authorization') authorization?: string,
  ): Promise<void> {
    await this.team.removeStageViewer(user, authorization, id, sub);
  }

  @Get('organisations/:id')
  async organisation(
    @CurrentUser() user: ShellUser,
    @Param('id', { schema: idSchema }) id: string,
    @Headers('authorization') authorization?: string,
  ): Promise<{ data: OrganisationTeam }> {
    return { data: await this.team.organisation(user, authorization, id) };
  }

  @UseGuards(NotViewingGuard)
  @Post('organisations/:id/invitations')
  async inviteToOrganisation(
    @CurrentUser() user: ShellUser,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: inviteToOrganisationSchema }) body: InviteToOrganisation,
    @Headers('authorization') authorization?: string,
  ): Promise<{ data: PendingInvitation }> {
    return {
      data: await this.team.inviteToOrganisation(user, authorization, id, body),
    };
  }

  @UseGuards(NotViewingGuard)
  @Delete('invitations/:id')
  @HttpCode(204)
  async withdrawInvitation(
    @CurrentUser() user: ShellUser,
    @Param('id', { schema: idSchema }) id: string,
    @Headers('authorization') authorization?: string,
  ): Promise<void> {
    await this.team.withdrawInvitation(user, authorization, id);
  }

  /** A new role, or a City User's apps. */
  @UseGuards(NotViewingGuard)
  @Patch('assignments/:id')
  async changeAssignment(
    @CurrentUser() user: ShellUser,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: changeAssignmentSchema }) body: ChangeAssignment,
    @Headers('authorization') authorization?: string,
  ): Promise<{ data: Member }> {
    return {
      data: await this.team.changeAssignment(user, authorization, id, body),
    };
  }

  /** Takes the role away: the person loses access to that city or organisation. */
  @UseGuards(NotViewingGuard)
  @Delete('assignments/:id')
  @HttpCode(204)
  async removeAssignment(
    @CurrentUser() user: ShellUser,
    @Param('id', { schema: idSchema }) id: string,
    @Headers('authorization') authorization?: string,
  ): Promise<void> {
    await this.team.removeAssignment(user, authorization, id);
  }
}
