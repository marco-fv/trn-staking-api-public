import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { RewardCircle } from '@trn-staking-dashboard-api/database-schema';

import { Model } from 'mongoose';
import { EraService } from '../era/era.service';
import { TConfigSchema } from '../config';
import { ConfigurationService } from '@trn-staking-dashboard-api/configuration';

@Injectable()
export class RewardCircleService {
  private logger = new Logger(RewardCircleService.name);
  private rewardCircleThreshold = 90;

  constructor(
    private configService: ConfigurationService<TConfigSchema>,
    @InjectModel(RewardCircle.name)
    private rewardCircleModel: Model<RewardCircle>,
    private eraService: EraService
  ) {
    this.rewardCircleThreshold = this.configService.get('staking.rewardCircle') as number;
  }

  async getCurrentRewardCircle() {
    return await this.rewardCircleModel.findOne({ finished: false }).sort({ createdAt: -1 });
  }

  async checkIfRewardCircleReachesThresholdAndUpdateCurrentEra(latestFinishedEraIndex: number) {
    this.logger.debug(`latestFinishedEraIndex: ${latestFinishedEraIndex}`);
    const current = await this.getCurrentRewardCircle();
    if (current) {
      const { startEraIndex } = current;

      // e.g threshold = 90
      // if the last finished era index is 289 and current active era is 290
      // then 289 - 200 = 89 + 1 = 90
      // end era index should be 289
      if (latestFinishedEraIndex - startEraIndex + 1 === this.rewardCircleThreshold) {
        const latestEra = await this.eraService.getEraByIndex(latestFinishedEraIndex);
        current.endEraIndex = latestFinishedEraIndex;
        current.currentEraIndex = latestFinishedEraIndex;
        current.endBlock = latestEra.endBlock;
        current.finished = true;
        await current.save();
        await this.createRewardCircle(latestFinishedEraIndex + 1);
      } else {
        current.currentEraIndex = latestFinishedEraIndex;
        await current.save();
      }
    } else {
      await this.createRewardCircle(latestFinishedEraIndex);
    }
  }

  async createRewardCircle(startEraIndex: number) {
    const startEra = await this.eraService.getEraByIndex(startEraIndex);

    await this.rewardCircleModel.updateOne(
      {
        startEraIndex,
        startBlock: startEra.startBlock,
      },
      {
        startEraIndex,
        startBlock: startEra.startBlock,
        currentEraIndex: startEraIndex,
      },
      { upsert: true }
    );
  }
}
