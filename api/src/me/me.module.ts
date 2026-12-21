import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.ts';
import { MeController } from './me.controller.ts';
import { NotViewingGuard } from './not-viewing.guard.ts';
import { PeopleRepository } from './people.repository.ts';
import { ViewAsService } from './view-as.service.ts';

@Module({
  imports: [AuthModule],
  controllers: [MeController],
  providers: [PeopleRepository, ViewAsService, NotViewingGuard],
  exports: [PeopleRepository, NotViewingGuard],
})
export class MeModule {}
