import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.ts';
import { TeamRepository } from '../team/team.repository.ts';
import { MeController } from './me.controller.ts';
import { NotViewingGuard } from './not-viewing.guard.ts';
import { PeopleRepository } from './people.repository.ts';
import { ViewAsService } from './view-as.service.ts';

@Module({
  imports: [AuthModule],
  controllers: [MeController],
  // TeamRepository is here because GET /me accepts invitations; TeamModule uses it from here.
  providers: [PeopleRepository, ViewAsService, NotViewingGuard, TeamRepository],
  exports: [PeopleRepository, NotViewingGuard, TeamRepository],
})
export class MeModule {}
