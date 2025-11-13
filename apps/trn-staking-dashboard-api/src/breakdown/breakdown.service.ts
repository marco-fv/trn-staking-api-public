import { Injectable } from '@nestjs/common';
import { EraService } from '../era/era.service';
import { AccountService } from '../account/account.service';
import { RewardPointsService } from '../reward-points/reward-points.service';

@Injectable()
export class BreakdownService {
  constructor(
    private earService: EraService,
    private accountService: AccountService,
    private rewardPointsService: RewardPointsService
  ) {}

  async generateReport(address: string) {
    const rewardCircle = await this.earService.getCurrentRewardCircle();
    const era = await this.earService.getLatestEra();
    const balanceHistory = await this.accountService.getUserBalanceChange(address);
    const effectiveBalances =
      await this.accountService.getUserEffectiveBalancesInCurrentRewardCircle(address);

    const userTotalReward = await this.accountService.calculateUserTotalReward(
      address,
      rewardCircle.startBlock,
      era.endBlock
    );
    const totalReward = await this.accountService.calculateTotalReward(
      rewardCircle.startBlock,
      era.endBlock
    );
    const userWorkpoints = await this.rewardPointsService.getUserRewardPointsInDefaultCircle(
      address,
      rewardCircle.startEraIndex, 
      rewardCircle.currentEraIndex
    );
    const userTotalRewardPoints = await this.rewardPointsService.getUserTotalRewardPointsInBlockRange(
      address,
      rewardCircle.startBlock,
      era.endBlock
    );
    const totalRewardPoints = await this.rewardPointsService.getTotalRewardPointsInBlockRange(
      rewardCircle.startBlock,
      era.endBlock
    );

    return {
      address,
      rewardCircle,
      era,
      balanceHistory,
      effectiveBalances,
      userTotalReward,
      userRewardShare: ((100 * userTotalReward) / Number(totalReward)).toFixed(6),
      totalReward,
      userWorkpoints,
      userTotalRewardPoints,
      userRewardPointsShare: ((100 * userTotalRewardPoints) / Number(totalRewardPoints)).toFixed(6),
      totalRewardPoints,
    };
  }
}
