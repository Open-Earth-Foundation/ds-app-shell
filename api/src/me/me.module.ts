import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { MeController } from './me.controller.js';
import { NotViewingGuard } from './not-viewing.guard.js';
import { PeopleRepository } from './people.repository.js';
import { ViewAsService } from './view-as.service.js';

@Module({
  imports: [AuthModule],
  controllers: [MeController],
  providers: [PeopleRepository, ViewAsService, NotViewingGuard],
  exports: [PeopleRepository, NotViewingGuard],
})
export class MeModule {}
