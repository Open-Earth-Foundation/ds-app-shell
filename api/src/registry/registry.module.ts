import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { MeModule } from '../me/me.module.js';
import { RegistryController } from './registry.controller.js';
import { RegistryRepository } from './registry.repository.js';
import { MANIFEST_FETCH, RegistryService } from './registry.service.js';

@Module({
  imports: [AuthModule, MeModule],
  controllers: [RegistryController],
  providers: [
    RegistryRepository,
    RegistryService,
    { provide: MANIFEST_FETCH, useValue: fetch },
  ],
  exports: [RegistryService, RegistryRepository],
})
export class RegistryModule {}
