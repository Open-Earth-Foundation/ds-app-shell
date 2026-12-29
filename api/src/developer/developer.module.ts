import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.ts';
import { MeModule } from '../me/me.module.ts';
import { RegistryModule } from '../registry/registry.module.ts';
import { DeveloperController } from './developer.controller.ts';
import { DeveloperService } from './developer.service.ts';
import { PublishRequestsRepository } from './publish-requests.repository.ts';

/** Self-service apps: developers register their own, the Tech Team reviews. */
@Module({
  imports: [AuthModule, MeModule, RegistryModule],
  controllers: [DeveloperController],
  // IdentityDeveloperClient comes from RegistryModule, whose installs open
  // an app's sign-in too.
  providers: [DeveloperService, PublishRequestsRepository],
})
export class DeveloperModule {}
