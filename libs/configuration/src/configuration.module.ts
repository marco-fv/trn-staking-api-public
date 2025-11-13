import { DynamicModule, Global, Module } from '@nestjs/common';

import Convict from 'convict';

import { ConfigurationService } from './configuration.service';

@Global()
@Module({})
export class ConfigurationModule {
  static register<T>(schema: Convict.Schema<T>): DynamicModule {
    return {
      global: true,
      module: ConfigurationModule,
      providers: [
        {
          provide: 'SCHEMA',
          useValue: schema,
        },
        ConfigurationService<T>,
      ],
      exports: [ConfigurationService<T>],
    };
  }
}
