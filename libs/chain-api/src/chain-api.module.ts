import { Module } from '@nestjs/common';

import { ChainApiService } from './chain-api.service';

@Module({
  providers: [ChainApiService],
  exports: [ChainApiService],
  imports: [],
})
export class ChainApiModule {}
