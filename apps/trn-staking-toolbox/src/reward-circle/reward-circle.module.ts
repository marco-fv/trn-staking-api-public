import { Module } from '@nestjs/common';
import { RewardCircleService } from './reward-circle.service';
import { MongooseModule } from '@nestjs/mongoose';
import { RewardCircle, RewardCircleSchema } from '@trn-staking-dashboard-api/database-schema';
import { EraModule } from '../era/era.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: RewardCircle.name,
        schema: RewardCircleSchema,
      },
    ]),
    EraModule,
  ],
  controllers: [],
  providers: [RewardCircleService],
  exports: [RewardCircleService],
})
export class RewardCircleModule {}
