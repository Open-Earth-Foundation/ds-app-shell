import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { DrizzleModule } from '@nestjs/drizzle';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { type Env, validateEnv } from './config/env.js';
import { DeveloperModule } from './developer/developer.module.js';
import { createDatabase } from './db/drizzle.js';
import { HealthController } from './health/health.controller.js';
import { MeModule } from './me/me.module.js';
import { RegistryModule } from './registry/registry.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        db: createDatabase(config.get('DATABASE_URL', { infer: true })),
      }),
    }),
    // Every route needs a valid access token unless it is marked @Public().
    // Bearer tokens only: this API keeps no sessions or refresh tokens.
    AuthenticationModule.forRoot({}),
    AuthModule,
    RegistryModule,
    MeModule,
    DeveloperModule,
  ],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}
