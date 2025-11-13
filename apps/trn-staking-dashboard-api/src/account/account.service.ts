import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { Injectable, Logger } from '@nestjs/common';
import {
  Ledger,
  Transaction,
  EffectiveBalance,
  LedgerDocument,
  TransactionDocument,
  EffectiveBalanceDocument,
  Balance,
  EraDocument,
  Era,
  RewardCircle,
  RewardCircleDocument,
  RewardDocument,
  Reward,
} from '@trn-staking-dashboard-api/database-schema';
import { ILedger } from '../interfaces/ledger';
import { EraService } from '../era/era.service';
import { IReportBalance, IReportEffectiveBalance } from '../interfaces/effective-balance';
import { RewardPointsService } from '../reward-points/reward-points.service';

@Injectable()
export class AccountService {
  private readonly logger = new Logger(AccountService.name);
  constructor(
    @InjectModel(RewardCircle.name)
    private rewardCircleModel: Model<RewardCircleDocument>,
    @InjectModel(Era.name)
    private eraModel: Model<EraDocument>,
    @InjectModel(Ledger.name)
    private ledgerModel: Model<LedgerDocument>,
    @InjectModel(Transaction.name)
    private transactionModel: Model<TransactionDocument>,
    @InjectModel(Balance.name)
    private balanceModel: Model<Balance>,
    @InjectModel(EffectiveBalance.name)
    private effectiveBalanceModel: Model<EffectiveBalanceDocument>,
    @InjectModel(Reward.name)
    private rewardModel: Model<RewardDocument>,
    private eraService: EraService,
    private rewardPointsService: RewardPointsService
  ) {}

  async getAccountLedgerByEndBlock(account: string, endBlock: number): Promise<ILedger> {
    const circle = await this.eraService.getCurrentRewardCircle();
    const ledgers = await this.ledgerModel.find({ account, endBlock }).exec();
    return {
      account,
      startBlock: circle.startBlock,
      endBlock,
      percentage: await this.getUserEffectiveBalancePercentage(
        account,
        circle.startBlock,
        endBlock
      ),
      total: ledgers.reduce((acc, cur) => acc + BigInt(cur.total), 0n).toString(),
    };
  }

  async getAccountLedgerOfLastActiveEra(account: string) {
    const lastActiveEra = await this.eraModel
      .findOne({ endBlock: { $ne: -1 } })
      .sort({ eraIndex: -1 });
    if (!lastActiveEra) return null;
    const lastEndBlock = lastActiveEra.endBlock;

    return await this.getAccountLedgerByEndBlock(account, lastEndBlock);
  }

  async getUserEffectiveBalancePercentage(account: string, start: number, end: number) {
    const userRecords = await this.getUserEffectiveBalance(account, start, end);
    const currentRewardCircle = await this.eraService.getCurrentRewardCircle();
    const currentEraIndex = currentRewardCircle.currentEraIndex;
    const currentReward = await this.rewardModel
      .findOne({ currentEraIndex: currentEraIndex })
      .exec();
    let totalReward = 0;
    if (currentReward) {
      totalReward = Number(currentReward.totalReward);
    } else {
      totalReward = await this.calculateTotalReward(start, end);
      await this.rewardModel.updateOne(
        { currentEraIndex: currentEraIndex },
        { totalReward: totalReward },
        { upsert: true }
      );
    }

    this.logger.log(`Total reward: ${totalReward}`);

    const usersReward = userRecords.reduce((acc, cur) => acc + Number(cur.reward), 0);

    return (100 * usersReward) / totalReward;
  }

  async calculateUserTotalReward(account: string, start: number, end: number) {
    const query = [
      {
        $match: {
          account: account,
          startBlock: { $gte: start },
          endBlock: { $lte: end },
        },
      },
      {
        $addFields: {
          rewardInt: {
            $convert: {
              input: '$reward',
              to: 'double',
            },
          },
        },
      },
      {
        $group: {
          _id: null,
          totalReward: {
            $sum: '$rewardInt',
          },
        },
      },
    ];

    const rewards = await this.effectiveBalanceModel.aggregate(query).exec();

    return rewards.length > 0 ? rewards[0].totalReward : 0;
  }

  async calculateTotalReward(start: number, end: number) {
    const query = [
      {
        $match: {
          startBlock: { $gte: start },
          endBlock: { $lte: end },
        },
      },
      {
        $addFields: {
          rewardInt: {
            $convert: {
              input: '$reward',
              to: 'double',
            },
          },
        },
      },
      {
        $group: {
          _id: null,
          totalReward: {
            $sum: '$rewardInt',
          },
        },
      },
    ];

    const rewards = await this.effectiveBalanceModel.aggregate(query).exec();

    return rewards[0].totalReward;
  }

  async getUserEffectiveBalance(account: string, start: number, end: number) {
    return await this.effectiveBalanceModel
      .find({ account, startBlock: { $gte: start }, endBlock: { $lte: end } })
      .exec();
  }

  async getLatestUserEffectiveBalance(account: string) {
    let lastActiveEra = await this.eraModel
      .findOne({ endBlock: { $ne: -1 } })
      .sort({ eraIndex: -1 });

    if (!lastActiveEra) return null;

    const lastEndBlock = lastActiveEra.endBlock;

    const count = await this.effectiveBalanceModel
      .count({ account, endBlock: lastEndBlock })
      .exec();

    let record = null;

    if (count === 0) {
      lastActiveEra = await this.eraModel
        .findOne({ endBlock: lastActiveEra.startBlock - 1 })
        .sort({ eraIndex: -1 });
      record = await this.getUserEffectiveBalanceByAccountAndEndBlock(
        account,
        lastActiveEra.startBlock - 1
      );
    } else {
      record = await this.getUserEffectiveBalanceByAccountAndEndBlock(
        account,
        lastActiveEra.endBlock
      );
    }

    return {
      account,
      rate: record.rate,
      accountType: record.type,
      eraIndex: lastActiveEra.eraIndex,
      endBlock: lastEndBlock,
      percentage: record.percentage,
      reward: record.reward,
      effectiveEras: record.effectiveEras,
      effectiveBalance: record.effectiveBalance,
      effectiveBlocks: record.effectiveBlocks,
    };
  }

  async getUserEffectiveBalanceByAccountAndEndBlock(account: string, endBlock: number) {
    const record = await this.effectiveBalanceModel.findOne({ account, endBlock }).exec();
    return record;
  }

  async getUserBalanceChange(address: string) {
    const lastActiveEra = await this.eraModel
      .findOne({ endBlock: { $ne: -1 } })
      .sort({ eraIndex: -1 });
    if (!lastActiveEra) return null;
    const lastEndBlock = lastActiveEra.endBlock;

    const balanceChange = await this.balanceModel
      .find({ account: address, endBlock: { $lte: lastEndBlock } })
      .exec();

    return balanceChange.map(
      (record) =>
        ({
          account: record.account,
          blockNumber: record.blocks,
          startBlock: record.startBlock,
          endBlock: record.endBlock,
          balance: record.balance,
        } as IReportBalance)
    );
  }

  async getUserEffectiveBalancesInCurrentRewardCircle(account: string) {
    const currentRewardCircle = await this.eraService.getCurrentRewardCircle();
    const startBlock = currentRewardCircle.startBlock;
    const currentEraIndex = currentRewardCircle.currentEraIndex;
    const endBlockEra = await this.eraService.getEraByIndex(currentEraIndex);
    const userRecords = await this.getUserEffectiveBalance(
      account,
      startBlock,
      endBlockEra.endBlock
    );
    return userRecords.map(
      (record) =>
        ({
          account: record.account,
          rate: record.rate,
          balance: record.balance,
          type: record.type,
          startBlock: record.startBlock,
          endBlock: record.endBlock,
          effectiveEras: record.effectiveEras,
          effectiveBalance: record.effectiveBalance,
          effectiveBlocks: record.effectiveBlocks,
          reward: record.reward,
        } as IReportEffectiveBalance)
    );
  }

  async getAccountRewardInACycle(account: string) {
    const rewardCircle = await this.eraService.getCurrentRewardCircle();
    const era = await this.eraService.getLatestEra();

    const userTotalReward = await this.calculateUserTotalReward(
      account,
      rewardCircle.startBlock,
      era.endBlock
    );
    const totalReward = await this.calculateTotalReward(
      rewardCircle.startBlock,
      era.endBlock
    );

    const userTotalWorkPoints =
      await this.rewardPointsService.getUserTotalRewardPointsInBlockRange(
        account,
        rewardCircle.startBlock,
        era.endBlock
      );
    const totalWorkPoints = await this.rewardPointsService.getTotalRewardPointsInBlockRange(
      rewardCircle.startBlock,
      era.endBlock
    );

    return {
      rewardCircle,
      era,
      userTotalReward,
      userTotalRewardInRoot: Number(userTotalReward) / 1000000,
      userRewardShare: ((100 * userTotalReward) / Number(totalReward)).toFixed(6),
      totalReward,
      userTotalWorkPoints,
      userWorkPointsShare: ((100 * userTotalWorkPoints) / Number(totalWorkPoints)).toFixed(6),
      totalWorkPoints,
    };
  }
}
