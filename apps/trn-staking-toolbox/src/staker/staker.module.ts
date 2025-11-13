import { Module } from '@nestjs/common';
import { StakerService } from './staker.service';
import { Staker, StakerSchema } from '@trn-staking-dashboard-api/database-schema';
import { MongooseModule } from '@nestjs/mongoose';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Staker.name,
        schema: StakerSchema,
      },
    ]),
  ],
  providers: [StakerService],
  exports: [StakerService],
})
export class StakerModule {}
