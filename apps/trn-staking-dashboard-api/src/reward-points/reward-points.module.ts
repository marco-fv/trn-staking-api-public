import { Module } from '@nestjs/common';
import { RewardPointsService } from './reward-points.service';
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
} from '@trn-staking-dashboard-api/database-schema';
import { RewardPointsController } from './reward-points.controller';
import { EraModule } from '../era/era.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: RewardCircle.name,
        schema: RewardCircleSchema,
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
  ],
  controllers: [RewardPointsController],
  providers: [RewardPointsService],
  exports: [RewardPointsService],
})
export class RewardPointsModule {}
