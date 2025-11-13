import { Module } from '@nestjs/common';
import { AccountService } from './account.service';
import { MongooseModule } from '@nestjs/mongoose';
import { AccountController } from './account.controller';
import {
  Ledger,
  LedgerSchema,
  Transaction,
  TransactionSchema,
  EffectiveBalance,
  EffectiveBalanceSchema,
  Balance,
  BalanceSchema,
  Era,
  EraSchema,
  RewardCircle,
  RewardCircleSchema,
  Reward,
  RewardSchema,
} from '@trn-staking-dashboard-api/database-schema';
import { EraModule } from '../era/era.module';
import { RewardPointsModule } from '../reward-points/reward-points.module';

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
      }
    ]),
    EraModule,
    RewardPointsModule,
  ],
  controllers: [AccountController],
  providers: [AccountService],
  exports: [AccountService],
})
export class AccountModule {}
