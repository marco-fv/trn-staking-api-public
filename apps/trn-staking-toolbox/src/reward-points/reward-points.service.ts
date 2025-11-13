import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  Era,
  EraDocument,
  NominatorPayout,
  NominatorPayoutDocument,
  ValidatorPayout,
  ValidatorPayoutDocument,
} from '@trn-staking-dashboard-api/database-schema';
import { ApiPromise } from '@polkadot/api';

@Injectable()
export class RewardPointsService {
  private logger: Logger = new Logger(RewardPointsService.name);
  private api: ApiPromise | undefined;
  constructor(
    @InjectModel(Era.name)
    private eraModel: Model<EraDocument>,
    @InjectModel(ValidatorPayout.name)
    private validatorPayoutModel: Model<ValidatorPayoutDocument>,
    @InjectModel(NominatorPayout.name)
    private nominatorPayoutModel: Model<NominatorPayoutDocument>
  ) {}

  async fetchLatestEraIndex() {
    const era = await this.eraModel.findOne({ endBlock: { $ne: -1 } }).sort({ eraIndex: -1 });
    return era.eraIndex;
  }

  async fetchAndSaveEraRewardPoints(eraIndex: number, api: ApiPromise) {
    this.api = api;
    const era = await this.eraModel.findOne({ eraIndex });
    const existingPayout = await this.validatorPayoutModel.find({
      startBlock: era.startBlock,
      endBlock: era.endBlock,
    });

    if (existingPayout.length > 0) {
      // this.logger.log(`Validators' Payout for era ${eraIndex} already exists`);
      return;
    }

    const allValidatorsPayout = await this.calculateEraRewardPointsForValidator(eraIndex);

    const validatorPayouts = [];
    const nominatorPayouts = [];

    for (const validatorPayout of allValidatorsPayout) {
      const { validator, validatorTotalPayout, nominators } = validatorPayout;
      const validatorReward = {
        eraIndex,
        validator,
        payout: validatorTotalPayout,
        startBlock: era.startBlock,
        endBlock: era.endBlock,
      };
      validatorPayouts.push(validatorReward);
      // await this.validatorPayoutModel.create(validatorReward);
      for (const nominatorPayout of nominators) {
        const { nominator, rewardPayout } = nominatorPayout;
        const nominatorReward = {
          eraIndex,
          validator,
          nominator,
          payout: rewardPayout,
          startBlock: era.startBlock,
          endBlock: era.endBlock,
        };
        nominatorPayouts.push(nominatorReward);
        // await this.nominatorPayoutModel.create(nominatorReward);
      }
    }

    const totalOfValidatorPayout = validatorPayouts.reduce(
      (acc, cur) => acc + Number(cur.payout),
      0
    );
    const totalOfNominatorPayout = nominatorPayouts.reduce(
      (acc, cur) => acc + Number(cur.payout),
      0
    );

    const poolSize = totalOfNominatorPayout + totalOfValidatorPayout;
    const validatorPayoutWithPercentage = validatorPayouts.map((validatorPayout) => {
      const { payout } = validatorPayout;
      const percentage = (payout * 100) / poolSize;
      return { ...validatorPayout, percentage };
    });
    const nominatorPayoutWithPercentage = nominatorPayouts.map((nominatorPayout) => {
      const { payout } = nominatorPayout;
      const percentage = (payout * 100) / poolSize;
      return { ...nominatorPayout, percentage };
    });
    // TODO: need to change to bulk upsert
    const validatorPayoutsToSave = validatorPayoutWithPercentage.map((validatorPayout) => {
      const { validator, payout, startBlock, endBlock } = validatorPayout;
      return {
        updateOne: {
          filter: { validator: new RegExp(validator, 'i'), startBlock, endBlock, payout },
          update: { ...validatorPayout },
          upsert: true,
        },
      } as any;
    });
    await this.validatorPayoutModel.bulkWrite(validatorPayoutsToSave);

    const nominatorPayoutsToSave = nominatorPayoutWithPercentage.map((nominatorPayout) => {
      const { validator, nominator, payout, startBlock, endBlock } = nominatorPayout;
      return {
        updateOne: {
          filter: {
            validator: new RegExp(validator, 'i'),
            nominator: new RegExp(nominator, 'i'),
            startBlock,
            endBlock,
            payout,
          },
          update: { ...nominatorPayout },
          upsert: true,
        },
      } as any;
    });
    await this.nominatorPayoutModel.bulkWrite(nominatorPayoutsToSave);
  }

  async calculateEraRewardPointsForValidator(eraIndex: number) {
    const rewards = await this.readEraRewardPoints(eraIndex);
    const { total, individual } = rewards;
    const validators = Object.keys(individual);
    const allValidatorsPayout = [];
    for (const validator of validators) {
      const validatorRewardsPoints = individual[validator];
      const validatorPayout = await this.calculateEraRewardPoints(
        eraIndex,
        validator,
        validatorRewardsPoints
      );
      allValidatorsPayout.push({ validator, ...validatorPayout });
    }
    return allValidatorsPayout;
  }

  async calculateEraRewardPoints(eraIndex: number, validator: string, validatorRewardsPoints: any) {
    const validatorPrefs = await this.readValidatorPrefs(validator);
    const { commission, blocked } = validatorPrefs;

    const validatorExposure = await this.readStakingExposure(eraIndex, validator);

    const { total: totalExposure, own, others } = validatorExposure;

    const validatorCommissionPayout = (commission / 1000000000) * validatorRewardsPoints;

    const validatorLeftoverPayout = validatorRewardsPoints - validatorCommissionPayout;

    const validatorExposureRatio = own / totalExposure;

    const validatorStakingPayout = validatorLeftoverPayout * validatorExposureRatio;

    const validatorTotalPayout = validatorCommissionPayout + validatorStakingPayout;

    // Nominators
    const nominatorsRewardPayout = [];
    for (const nominator of others) {
      const { who, value } = nominator;

      const nominatorExposureRatio = value / totalExposure;
      const nominatorRewardPayout = validatorLeftoverPayout * nominatorExposureRatio;

      nominatorsRewardPayout.push({
        nominator: who,
        rewardPayout: nominatorRewardPayout,
      });
    }

    return { validatorTotalPayout, nominators: nominatorsRewardPayout };
  }

  async readEraRewardPoints(eraIndex: number) {
    const eraPoints = await this.api.query.staking.erasRewardPoints(eraIndex);
    const { total, individual } = eraPoints.toJSON() as any;

    return { total, individual };
  }

  async readValidatorPrefs(validator: string) {
    const prefs = await this.api.query.staking.validators(validator);
    const { commission, blocked } = prefs.toJSON() as any;

    return { commission, blocked };
  }

  async readStakingExposure(eraIndex: number, validator: string) {
    const exposure = await this.api.query.staking.erasStakersClipped(eraIndex, validator);
    const { total, own, others } = exposure.toJSON() as any;

    return { total, own, others };
  }
}
