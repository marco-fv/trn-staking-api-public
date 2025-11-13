import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { Injectable } from '@nestjs/common';
import {
  ValidatorPayout,
  NominatorPayout,
  ValidatorPayoutDocument,
  NominatorPayoutDocument,
  RewardCircle,
  RewardCircleDocument,
  EraDocument,
  Era,
  Quota,
  QuotaDocument,
} from '@trn-staking-dashboard-api/database-schema';
import { EraService } from '../era/era.service';

@Injectable()
export class RewardPointsService {
  constructor(
    @InjectModel(RewardCircle.name)
    private rewardCircleModel: Model<RewardCircleDocument>,
    @InjectModel(Era.name)
    private eraModel: Model<EraDocument>,
    @InjectModel(ValidatorPayout.name)
    private validatorPayoutModel: Model<ValidatorPayoutDocument>,
    @InjectModel(NominatorPayout.name)
    private nominatorPayoutModel: Model<NominatorPayoutDocument>,
    @InjectModel(Quota.name)
    private quotaModel: Model<QuotaDocument>,
    private eraService: EraService
  ) {}

  //TODO: mock data at the moment
  async getTotalRewardPoints() {
    const stakerPool = await this.quotaModel.findOne({ name: 'staker_pool' }).exec();
    const validatorPool = await this.quotaModel.findOne({ name: 'validator_pool' }).exec();

    const staker_pool = stakerPool?.total || '0';
    const validator_pool = validatorPool?.total || '0';

    return {
      validator_pool,
      staker_pool,
      total: (Number(staker_pool) + Number(validator_pool)).toFixed(6),
    };
  }

  async getAccountRewardPointsInDefaultCircle(account: string) {
    const rewardCircle = await this.eraService.getCurrentRewardCircle();
    const latestEra = await this.eraService.getLatestEra();

    const validatorRewardPoints = await this.getValidatorRewardPointsInBlockRange(
      account,
      rewardCircle.startBlock,
      latestEra.endBlock
    );

    if (validatorRewardPoints) {
      const { validator, ...rest } = validatorRewardPoints;
      return {
        account: validator,
        ...rest,
      };
    } else {
      const nominatorRewardPoints = await this.getNominatorRewardPointsInBlockRange(
        account,
        rewardCircle.startBlock,
        latestEra.endBlock
      );
      const { nominator, ...rest } = nominatorRewardPoints;
      return {
        account: nominator,
        ...rest,
      };
    }
  }

  async getNominatorRewardPointsInDefaultCircle(nominator: string) {
    const rewardCircle = await this.eraService.getCurrentRewardCircle();
    const latestEra = await this.eraService.getLatestEra();

    return this.getNominatorRewardPointsInBlockRange(
      nominator,
      rewardCircle.startBlock,
      latestEra.endBlock
    );
  }

  async getValidatorRewardPointsInBlockRange(validator: string, start: number, end: number) {
    const result = await this.nominatorPayoutModel
      .find({
        validator: new RegExp(validator, 'i'),
        startBlock: { $gte: start },
        endBlock: { $lte: end },
      })
      .exec();

    if (result.length === 0) {
      return {
        validator,
        percentage: 0,
        payout: 0,
        startBlock: start,
        endBlock: end,
      };
    }

    const averagePercentage =
      result.reduce((acc, curr) => acc + curr.percentage, 0) / result.length;

    const totalRewardPoints = result.reduce((acc, curr) => acc + Number(curr.payout), 0);

    return {
      validator,
      percentage: averagePercentage,
      payout: totalRewardPoints,
      startBlock: start,
      endBlock: end,
    };
  }

  async getTotalRewardPointsInBlockRange(start: number, end: number) {
    const query = [
      {
        $match: {
          startBlock: {
            $gte: start,
          },
          endBlock: {
            $lte: end,
          },
        },
      },
      {
        $addFields: {
          rewards: {
            $convert: {
              input: '$payout',
              to: 'double',
            },
          },
        },
      },
      {
        $group: {
          _id: null,
          totalReward: {
            $sum: '$rewards',
          },
        },
      },
    ];

    const nominatorTotalReward = await this.nominatorPayoutModel.aggregate(query).exec();
    const nominatorTotalRewardPoints = nominatorTotalReward[0]?.totalReward || 0;

    const validatorTotalReward = await this.validatorPayoutModel.aggregate(query).exec();
    const validatorTotalRewardPoints = validatorTotalReward[0]?.totalReward || 0;
    return Number(nominatorTotalRewardPoints) + Number(validatorTotalRewardPoints);
  }

  async getUserRewardPointsInDefaultCircle(account: string, startEra: number, endEra: number) {
    let usersRewardPoints = [];
    const nominatorRewardPoints = await this.nominatorPayoutModel
    .find({
      nominator: new RegExp(account, 'i'),
      $and: [{ eraIndex: { $gte: startEra } }, { eraIndex: { $lte: endEra } }],
    })
    .exec();
    usersRewardPoints = [
      ...nominatorRewardPoints.map((n) => ({
        eraIndex: n.eraIndex,
        account: n.nominator,
        role: 'nominator',
        nominatedValidator: n.validator,
        payout: n.payout,
        startBlock: n.startBlock,
        endBlock: n.endBlock,
      }))
    ] 
    const validatorRewardPoints = await this.validatorPayoutModel
    .find({
      validator: new RegExp(account, 'i'),
      $and: [{ eraIndex: { $gte: startEra } }, { eraIndex: { $lte: endEra } }],
    })
    usersRewardPoints = [
      ...usersRewardPoints,
      ...validatorRewardPoints.map((n) => ({
        eraIndex: n.eraIndex,
        account: n.validator,
        nominatedValidator: '',
        role: 'validator',
        payout: n.payout,
        startBlock: n.startBlock,
        endBlock: n.endBlock,
      }))
    ] 

    return usersRewardPoints;
  }

  async getUserTotalRewardPointsInBlockRange(account: string, start: number, end: number) {
    const query = [
      {
        $match: {
          nominator: new RegExp(account, 'i'),
          startBlock: {
            $gte: start,
          },
          endBlock: {
            $lte: end,
          },
        },
      },
      {
        $addFields: {
          rewards: {
            $convert: {
              input: '$payout',
              to: 'double',
            },
          },
        },
      },
      {
        $group: {
          _id: null,
          totalReward: {
            $sum: '$rewards',
          },
        },
      },
    ];
    
    const result = await this.nominatorPayoutModel.aggregate(query).exec();
    return result[0]?.totalReward || 0;
  }

  async getNominatorRewardPointsInBlockRange(nominator: string, start: number, end: number) {
    const result = await this.nominatorPayoutModel
      .find({
        nominator: new RegExp(nominator, 'i'),
        startBlock: { $gte: start },
        endBlock: { $lte: end },
      })
      .exec();

    if (result.length === 0) {
      return {
        nominator,
        percentage: 0,
        payout: 0,
        startBlock: start,
        endBlock: end,
      };
    }

    const userTotal = result.reduce((acc, curr) => acc + Number(curr.payout), 0);
    const totalRewardPoints = await this.getTotalRewardPointsInBlockRange(start, end);
    return {
      nominator,
      percentage: (100 * Number(userTotal)) / totalRewardPoints,
      payout: userTotal,
      startBlock: start,
      endBlock: end,
    };
  }

  async getValidatorRewards(eraIndex: number, validator: string): Promise<ValidatorPayout> {
    return this.validatorPayoutModel
      .findOne({ eraIndex, validator: new RegExp(validator, 'i') })
      .exec();
  }

  async getValidatorRewardsByEra(eraIndex: number): Promise<ValidatorPayout[]> {
    return this.validatorPayoutModel.find({ eraIndex }).exec();
  }

  async getNominatorRewardsByEraAndValidator(
    eraIndex: number,
    validator: string
  ): Promise<NominatorPayout[]> {
    return this.nominatorPayoutModel
      .find({ eraIndex, validator: new RegExp(validator, 'i') })
      .exec();
  }

  async getNominatorRewards(eraIndex: number, nominator: string) {
    return this.nominatorPayoutModel
      .findOne({ eraIndex, nominator: new RegExp(nominator, 'i') })
      .exec();
  }
}
