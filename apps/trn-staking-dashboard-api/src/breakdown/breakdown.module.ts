import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  ValidatorPayout,
  ValidatorPayoutSchema,
  NominatorPayout,
  NominatorPayoutSchema,
  RewardCircle,
  RewardCircleSchema,
  Era,
  EraSchema,
  Quota,
  QuotaSchema,
  EffectiveBalance,
  EffectiveBalanceSchema,
} from '@trn-staking-dashboard-api/database-schema';
import { BreakdownController } from './breakdown.controller';
import { AccountModule } from '../account/account.module';
import { RewardPointsModule } from '../reward-points/reward-points.module';
import { EraModule } from '../era/era.module';
import { BreakdownService } from './breakdown.service';


@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: RewardCircle.name,
        schema: RewardCircleSchema,
      },
      {
        name: EffectiveBalance.name,
        schema: EffectiveBalanceSchema,
      },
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
      {
        name: Quota.name,
        schema: QuotaSchema,
      },
    ]),
    EraModule,
    AccountModule,
    RewardPointsModule,
  ],
  controllers: [BreakdownController],
  providers: [BreakdownService],
  exports: [BreakdownService],
})
export class BreakdownModule {}

