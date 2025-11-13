/**
 * This is not a production server yet!
 * This is only a minimal backend to get started.
 */

import { Logger, RequestMethod, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';
import { ConfigurationService } from '@trn-staking-dashboard-api/configuration';
import { TConfigSchema } from './config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    })
  );

  app.setBaseViewsDir(join(__dirname, '.', 'views'));
  app.setViewEngine('ejs');

  const config = await app.resolve(ConfigurationService<TConfigSchema>);

  const origin = config.get('cors.origin') as string;
  const methods = config.get('cors.methods') as string;
  const cors = {
    origin: origin === '*' ? origin : origin.split(','),
    methods: methods.split(','),
    credentials: true,
  };
  app.enableCors(cors);

  const globalPrefix = 'api';
  app.setGlobalPrefix(globalPrefix, {
    exclude: [
      { path: 'breakdown', method: RequestMethod.GET },
      { path: 'breakdown', method: RequestMethod.POST },

    ],
  });

  const port = process.env.PORT || 3000;
  await app.listen(port);
  Logger.log(`🚀 Application is running on: http://localhost:${port}/${globalPrefix}`);
}

bootstrap();
