import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  RewardCircle,
  RewardCircleDocument,
  Era,
  EraDocument,
} from '@trn-staking-dashboard-api/database-schema';
import { Model } from 'mongoose';
import { IRewardCircle } from '../interfaces/reward-circle';

@Injectable()
export class EraService {
  constructor(
    @InjectModel(RewardCircle.name)
    private rewardCircleModel: Model<RewardCircleDocument>,
    @InjectModel(Era.name)
    private eraModel: Model<EraDocument>
  ) {}

  async getEraByIndex(eraIndex: number): Promise<Era> {
    const result = await this.eraModel.findOne({ eraIndex });
    if (!result) throw new NotFoundException('No era found');
    return result;
  }

  async getLatestEra(): Promise<Era> {
    const lastActiveEra = await this.eraModel
      .findOne({ endBlock: { $ne: -1 } })
      .sort({ eraIndex: -1 });
    return lastActiveEra;
  }

  async getCurrentRewardCircle(): Promise<IRewardCircle> {
    const result = await this.rewardCircleModel
      .findOne({ finished: false })
      .sort({ startBlock: -1 });

    if (!result) throw new NotFoundException('No reward circle found');

    return {
      startBlock: result.startBlock,
      startEraIndex: result.startEraIndex,
      currentEraIndex: result.currentEraIndex,
      finished: result.finished,
    };
  }
}
