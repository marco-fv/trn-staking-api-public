import { Controller, Get } from '@nestjs/common';
import { HealthCheck, HealthCheckService } from '@nestjs/terminus';

import { DbHealthService } from './db-health.service';

@Controller('health')
export class DbHealthCheckController {
  constructor(private readonly health: HealthCheckService, private readonly db: DbHealthService) {}

  @Get()
  @HealthCheck()
  check() {
    return this.health.check([() => this.db.pingCheck('mongodb')]);
  }
}
