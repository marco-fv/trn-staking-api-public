import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  EffectiveBalance,
  Era,
  EraDocument,
  Quota,
} from '@trn-staking-dashboard-api/database-schema';
import { Model } from 'mongoose';
import { RewardCircleService } from '../reward-circle/reward-circle.service';

@Injectable()
export class PriceService {
  private logger = new Logger(PriceService.name);
  constructor(
    @InjectModel(Era.name)
    private eraModel: Model<EraDocument>,
    @InjectModel(EffectiveBalance.name)
    private effectiveBalanceModel: Model<EffectiveBalance>,
    @InjectModel(Quota.name)
    private quotaModel: Model<Quota>,
    private readonly rewardCircleService: RewardCircleService
  ) {}

  async getEraByIndex(eraIndex: number): Promise<Era> {
    const result = await this.eraModel.findOne({ eraIndex });
    return result;
  }

  async getLatestEra(): Promise<Era> {
    const lastActiveEra = await this.eraModel
      .findOne({ endBlock: { $ne: -1 } })
      .sort({ eraIndex: -1 });
    return lastActiveEra;
  }

  async getCurrentRewardCircleTotalRootReward() {
    const rewardCircle = await this.rewardCircleService.getCurrentRewardCircle();
    const latestEra = await this.getEraByIndex(rewardCircle.currentEraIndex);

    const totalRewardRoot = await this.getTotalRewardRoot(
      rewardCircle.startBlock,
      latestEra.endBlock
    );

    return totalRewardRoot;
  }

  async getTotalRewardRoot(startBlock: number, endBlock: number) {
    const effectiveBalanceData = await this.effectiveBalanceModel
      .find({
        startBlock: { $gte: startBlock },
        endBlock: { $lte: endBlock },
      })
      .exec();

    const totalRewardRoot = effectiveBalanceData.reduce((acc, cur) => acc + Number(cur.reward), 0);
    return totalRewardRoot;
  }

  async saveVortext(data: { staker_pool: string; validator_pool: string }) {
    this.logger.log('Saving Vortex data', data);
    await this.quotaModel.updateOne(
      { name: 'staker_pool' },
      { $set: { total: data.staker_pool } },
      { upsert: true }
    );
    await this.quotaModel.updateOne(
      { name: 'validator_pool' },
      { $set: { total: data.validator_pool } },
      { upsert: true }
    );
  }

  async getRootPrice() {
    return Promise.resolve(1);
  }

  async getVortexPrice() {
    return Promise.resolve(1);
  }
}
