import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { DrizzleModule } from '@nestjs/drizzle';
import { AppController } from './app.controller.ts';
import { AppService } from './app.service.ts';
import { AuthModule } from './auth/auth.module.ts';
import { type Env, validateEnv } from './config/env.ts';
import { DeveloperModule } from './developer/developer.module.ts';
import { createDatabase } from './db/drizzle.ts';
import { HealthController } from './health/health.controller.ts';
import { MeModule } from './me/me.module.ts';
import { RegistryModule } from './registry/registry.module.ts';
import { TeamModule } from './team/team.module.ts';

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
    TeamModule,
  ],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}
