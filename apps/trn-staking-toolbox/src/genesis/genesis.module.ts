import { Module } from '@nestjs/common';
import { GenesisService } from './genesis.service';
import {
  GenesisValidator,
  GenesisValidatorSchema,
} from '@trn-staking-dashboard-api/database-schema';
import { MongooseModule } from '@nestjs/mongoose';
import { ChainApiModule } from '@trn-staking-dashboard-api/chain-api';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: GenesisValidator.name,
        schema: GenesisValidatorSchema,
      },
    ]),
    ChainApiModule,
  ],
  controllers: [],
  providers: [GenesisService],
  exports: [GenesisService],
})
export class GenesisModule {}
