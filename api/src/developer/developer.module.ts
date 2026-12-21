import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { MeModule } from '../me/me.module.js';
import { RegistryModule } from '../registry/registry.module.js';
import {
  DeveloperController,
  ShellClientGuard,
} from './developer.controller.js';
import { DeveloperService } from './developer.service.js';
import { IdentityDeveloperClient } from './identity-developer.client.js';
import { PublishRequestsRepository } from './publish-requests.repository.js';

/** Self-service apps: developers register their own, the Tech Team reviews. */
@Module({
  imports: [AuthModule, MeModule, RegistryModule],
  controllers: [DeveloperController],
  providers: [
    DeveloperService,
    IdentityDeveloperClient,
    PublishRequestsRepository,
    ShellClientGuard,
  ],
})
export class DeveloperModule {}
