import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Era,
  EraSchema,
  RewardCircle,
  RewardCircleSchema,
} from '@trn-staking-dashboard-api/database-schema';
import { EraService } from './era.service';
import { EraController } from './era.controller';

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
    ]),
  ],
  providers: [EraService],
  exports: [EraService],
  controllers: [EraController]
})
export class EraModule {}
