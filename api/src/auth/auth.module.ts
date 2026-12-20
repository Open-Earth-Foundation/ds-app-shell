import { Module } from '@nestjs/common';
import { AdminGuard } from './admin.guard.js';
import { DevFakeProvider } from './dev-fake.provider.js';
import { IdentityBearerProvider } from './identity-bearer.provider.js';
import { IdentityProfileService } from './identity-profile.service.js';
import { RegisteredClients } from './registered-clients.service.js';

/** Credential providers for the global guard, the caller's profile and the admin check. */
@Module({
  providers: [
    IdentityBearerProvider,
    DevFakeProvider,
    IdentityProfileService,
    AdminGuard,
    RegisteredClients,
  ],
  exports: [IdentityProfileService, AdminGuard, RegisteredClients],
})
export class AuthModule {}
