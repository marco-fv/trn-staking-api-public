import { DynamicModule, Global } from '@nestjs/common';
import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';

import { DbHealthCheckController } from './db-health.controller';
import { DbHealthService } from './db-health.service';
import { HealthCheckController } from './health.controller';

export interface HealthModuleRegisterOptions {
  requireDbCheck: boolean;
}

@Global()
@Module({})
export class HealthCheckModule {
  static register({ requireDbCheck = false }: HealthModuleRegisterOptions): DynamicModule {
    return {
      global: true,
      module: HealthCheckModule,
      imports: [TerminusModule],
      controllers: requireDbCheck ? [DbHealthCheckController] : [HealthCheckController],
      providers: requireDbCheck ? [DbHealthService] : [],
      exports: requireDbCheck ? [DbHealthService] : [],
    };
  }
}
