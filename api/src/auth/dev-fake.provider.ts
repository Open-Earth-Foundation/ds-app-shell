import { type ExecutionContext, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AuthenticationProvider,
  AuthenticationRegistry,
} from '@nestjs/authentication';
import type { Env } from '../config/env.js';
import { DEV_FAKE_SUB, DEV_FAKE_TOKEN, type ShellUser } from './shell-user.js';

/**
 * DEV ONLY. With DS_DEV_FAKE_LOGIN=true, `Authorization: Bearer dev-fake-user`
 * is a fixed user, so the shell can be shown without the identity service.
 * Off by default, and the app refuses to start with it in production.
 */
@Injectable()
export class DevFakeProvider extends AuthenticationProvider<ShellUser> {
  private readonly enabled: boolean;

  constructor(
    config: ConfigService<Env, true>,
    registry: AuthenticationRegistry,
  ) {
    super();
    this.enabled = config.get('DS_DEV_FAKE_LOGIN', { infer: true });
    if (this.enabled) {
      new Logger(DevFakeProvider.name).warn(
        'DS_DEV_FAKE_LOGIN is on: a fixed DEV-ONLY user can call this API.',
      );
    }
    registry.registerProvider(this, { order: 0 });
  }

  authenticate(context: ExecutionContext) {
    if (!this.enabled) return null;
    if (this.header(context, 'authorization') !== `Bearer ${DEV_FAKE_TOKEN}`)
      return null;
    return {
      user: {
        sub: DEV_FAKE_SUB,
        clientId: 'ds-shell',
        shellClient: true,
        devFake: true,
      },
    };
  }
}
