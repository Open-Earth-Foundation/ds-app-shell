import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.ts';
import { MeModule } from '../me/me.module.ts';
import { TeamController } from './team.controller.ts';
import { TeamService } from './team.service.ts';

@Module({
  imports: [AuthModule, MeModule],
  controllers: [TeamController],
  // TeamRepository comes from MeModule.
  providers: [TeamService],
})
export class TeamModule {}
