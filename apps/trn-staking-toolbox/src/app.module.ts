import { Module } from '@nestjs/common';
import { ConfigurationModule } from '@trn-staking-dashboard-api/configuration';
import { ConfigSchema, TConfigSchema } from './config';
import { HealthCheckModule } from '@trn-staking-dashboard-api/health';
import { MongooseModule } from '@nestjs/mongoose';
import { MongodbModule, MongodbService } from '@trn-staking-dashboard-api/mongodb';
import { RewardPointsModule } from './reward-points/reward-points.module';
import { ChainApiModule } from '@trn-staking-dashboard-api/chain-api';
import { GenesisModule } from './genesis/genesis.module';
import { EraModule } from './era/era.module';
import { LedgerModule } from './ledger/ledger.module';
import { RewardCircleModule } from './reward-circle/reward-circle.module';
import { AppService } from './app.service';
import { ScheduleModule } from '@nestjs/schedule';
import { StakerModule } from './staker/staker.module';
import { HttpModule } from '@nestjs/axios';
import { PriceModule } from './price/price.module';
import { ChillEventModule } from './chill-event/chill-event.module';

@Module({
  imports: [
    ConfigurationModule.register<TConfigSchema>(ConfigSchema),
    MongooseModule.forRootAsync({
      imports: [MongodbModule],
      useExisting: MongodbService,
    }),
    ScheduleModule.forRoot(),
    ChainApiModule,
    HealthCheckModule.register({ requireDbCheck: true }),
    GenesisModule,
    EraModule,
    RewardPointsModule,
    RewardCircleModule,
    ChillEventModule,
    LedgerModule,
    StakerModule,
    PriceModule,
    HttpModule,
  ],
  controllers: [],
  providers: [AppService],
})
export class AppModule {}
