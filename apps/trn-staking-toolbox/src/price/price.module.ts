import { Module } from '@nestjs/common';
import { PriceService } from './price.service';
import { MongooseModule } from '@nestjs/mongoose';
import {
  EffectiveBalance,
  EffectiveBalanceSchema,
  Era,
  EraSchema,
  Quota,
  QuotaSchema,
} from '@trn-staking-dashboard-api/database-schema';
import { RewardCircleModule } from '../reward-circle/reward-circle.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Era.name,
        schema: EraSchema,
      },
      {
        name: EffectiveBalance.name,
        schema: EffectiveBalanceSchema,
      },
      {
        name: Quota.name,
        schema: QuotaSchema,
      },
    ]),
    RewardCircleModule  
  ],
  providers: [PriceService],
  exports: [PriceService],
})
export class PriceModule {}
