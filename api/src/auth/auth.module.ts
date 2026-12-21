import { Module } from '@nestjs/common';
import { AdminGuard } from './admin.guard.ts';
import { DevFakeProvider } from './dev-fake.provider.ts';
import { IdentityBearerProvider } from './identity-bearer.provider.ts';
import { IdentityProfileService } from './identity-profile.service.ts';
import { RegisteredClients } from './registered-clients.service.ts';
import { ShellClientGuard } from './shell-client.guard.ts';

/** Credential providers for the global guard, the caller's profile, and the shell and admin checks. */
@Module({
  providers: [
    IdentityBearerProvider,
    DevFakeProvider,
    IdentityProfileService,
    AdminGuard,
    ShellClientGuard,
    RegisteredClients,
  ],
  exports: [
    IdentityProfileService,
    AdminGuard,
    ShellClientGuard,
    RegisteredClients,
  ],
})
export class AuthModule {}
