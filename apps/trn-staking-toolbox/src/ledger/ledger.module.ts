import { Module } from '@nestjs/common';
import { LedgerService } from './ledger.service';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Ledger,
  LedgerSchema,
  TransactionSchema,
  EffectiveBalance,
  EffectiveBalanceSchema,
  Balance,
  BalanceSchema,
  GenesisValidator,
  GenesisValidatorSchema,
  Era,
  EraSchema,
  Staker,
  StakerSchema,
  RewardSchema,
  Reward,
} from '@trn-staking-dashboard-api/database-schema';
import { Transaction } from 'ethers';
import { ChillEventModule } from '../chill-event/chill-event.module';
import { StakerModule } from '../staker/staker.module';
import { RewardCircleModule } from '../reward-circle/reward-circle.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Era.name,
        schema: EraSchema,
        
      },
      {
        name: Staker.name,
        schema: StakerSchema,
      },
      {
        name: GenesisValidator.name,
        schema: GenesisValidatorSchema,
      },
      {
        name: Ledger.name,
        schema: LedgerSchema,
      },
      {
        name: Transaction.name,
        schema: TransactionSchema,
      },
      {
        name: EffectiveBalance.name,
        schema: EffectiveBalanceSchema,
      },
      {
        name: Balance.name,
        schema: BalanceSchema,
      },
      {
        name: Reward.name,
        schema: RewardSchema,
      },
    ]),
    ChillEventModule,
    StakerModule,
    RewardCircleModule,
  ],
  controllers: [],
  providers: [LedgerService],
  exports: [LedgerService],
})
export class LedgerModule {}
