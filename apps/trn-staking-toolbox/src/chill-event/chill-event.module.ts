import { Module } from '@nestjs/common';
import { ChillEventService } from './chill-event.service';
import { ChillEvent, ChillEventSchema } from '@trn-staking-dashboard-api/database-schema';
import { MongooseModule } from '@nestjs/mongoose';
import { EraModule } from '../era/era.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: ChillEvent.name,
        schema: ChillEventSchema,
      },
    ]),
    EraModule,
  ],
  providers: [ChillEventService],
  exports: [ChillEventService],
})
export class ChillEventModule {}
