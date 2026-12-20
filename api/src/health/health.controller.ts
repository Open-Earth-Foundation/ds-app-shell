import { Controller, Get } from '@nestjs/common';
import { Public } from '@nestjs/authentication';

/** Liveness: the process is up. Never touches the database. */
@Controller('health')
export class HealthController {
  @Public()
  @Get()
  health(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
