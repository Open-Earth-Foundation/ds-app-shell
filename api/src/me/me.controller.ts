import { Controller, Get, Headers } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { IdentityProfileService } from '../auth/identity-profile.service.js';
import type { ShellUser } from '../auth/shell-user.js';

export interface MeResponse {
  sub: string;
  email: string | null;
  name: string | null;
  /** OEF admin (email allowlist until the oef-admin role, CC-1428). */
  isAdmin: boolean;
  /** True when signed in as the DEV-ONLY fixed user. */
  devFake: boolean;
}

@Controller('me')
export class MeController {
  constructor(private readonly profiles: IdentityProfileService) {}

  /** The signed-in user. 401 without a valid access token. */
  @Get()
  async me(@CurrentUser() user: ShellUser, @Headers('authorization') authorization?: string): Promise<{ data: MeResponse }> {
    const profile = await this.profiles.profile(user, authorization);
    return {
      data: {
        sub: profile.sub,
        email: profile.email,
        name: profile.name,
        isAdmin: this.profiles.isAdmin(profile),
        devFake: Boolean(user.devFake),
      },
    };
  }
}
