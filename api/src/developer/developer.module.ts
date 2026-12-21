import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.ts';
import { MeModule } from '../me/me.module.ts';
import { RegistryModule } from '../registry/registry.module.ts';
import { DeveloperController } from './developer.controller.ts';
import { DeveloperService } from './developer.service.ts';
import { IdentityDeveloperClient } from './identity-developer.client.ts';
import { PublishRequestsRepository } from './publish-requests.repository.ts';

/** Self-service apps: developers register their own, the Tech Team reviews. */
@Module({
  imports: [AuthModule, MeModule, RegistryModule],
  controllers: [DeveloperController],
  providers: [
    DeveloperService,
    IdentityDeveloperClient,
    PublishRequestsRepository,
  ],
})
export class DeveloperModule {}
