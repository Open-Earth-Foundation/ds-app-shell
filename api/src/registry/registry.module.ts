import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.ts';
import { MeModule } from '../me/me.module.ts';
import { RegistryController } from './registry.controller.ts';
import { RegistryRepository } from './registry.repository.ts';
import { MANIFEST_FETCH, RegistryService } from './registry.service.ts';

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
