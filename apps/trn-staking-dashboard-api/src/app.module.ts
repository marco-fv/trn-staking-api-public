import { Module } from '@nestjs/common';
import { ConfigurationModule } from '@trn-staking-dashboard-api/configuration';
import { ConfigSchema, TConfigSchema } from './config';
import { HealthCheckModule } from '@trn-staking-dashboard-api/health';
import { MongooseModule } from '@nestjs/mongoose';
import { MongodbModule, MongodbService } from '@trn-staking-dashboard-api/mongodb';
import { RewardPointsModule } from './reward-points/reward-points.module';
import { AccountModule } from './account/account.module';
import { BreakdownModule } from './breakdown/breakdown.module';

@Module({
  imports: [
    ConfigurationModule.register<TConfigSchema>(ConfigSchema),
    MongooseModule.forRootAsync({
      imports: [MongodbModule],
      useExisting: MongodbService,
    }),
    HealthCheckModule.register({ requireDbCheck: true }),
    RewardPointsModule,
    AccountModule,
    BreakdownModule
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
