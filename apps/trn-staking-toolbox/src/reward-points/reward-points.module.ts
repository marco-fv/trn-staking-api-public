import { Module } from '@nestjs/common';
import { RewardPointsService } from './reward-points.service';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Era,
  EraSchema,
  ValidatorPayout,
  ValidatorPayoutSchema,
  NominatorPayout,
  NominatorPayoutSchema,
} from '@trn-staking-dashboard-api/database-schema';
import { ChainApiModule } from '@trn-staking-dashboard-api/chain-api';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Era.name,
        schema: EraSchema,
      },
      {
        name: ValidatorPayout.name,
        schema: ValidatorPayoutSchema,
      },
      {
        name: NominatorPayout.name,
        schema: NominatorPayoutSchema,
      },
    ]),
    ChainApiModule,
  ],
  controllers: [],
  providers: [RewardPointsService],
  exports: [RewardPointsService],
})
export class RewardPointsModule {}
