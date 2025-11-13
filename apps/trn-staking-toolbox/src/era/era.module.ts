import { Module } from '@nestjs/common';
import { EraService } from './era.service';
import { MongooseModule } from '@nestjs/mongoose';
import { Era, EraSchema } from '@trn-staking-dashboard-api/database-schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Era.name,
        schema: EraSchema,
      },
    ]),
  ],
  controllers: [],
  providers: [EraService],
  exports: [EraService],
})
export class EraModule {}
