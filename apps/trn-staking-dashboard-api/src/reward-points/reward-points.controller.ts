import { Controller, Get, Param } from '@nestjs/common';
import { RewardPointsService } from './reward-points.service';

@Controller('reward-points')
export class RewardPointsController {
  constructor(
    private readonly service: RewardPointsService,
  ) {}

  @Get('total')
  async getTotalRewardPoints() {
    return await this.service.getTotalRewardPoints();
  }

  @Get('nominators/:nominator')
  async getNominatorRewardPointsInDefaultCircle(@Param('nominator') nominator: string) {
    return await this.service.getNominatorRewardPointsInDefaultCircle(nominator);
  }

  @Get('nominators/:nominator/blocks/:start/:end')
  async getNominatorRewardPointsInBlockRange(
    @Param('nominator') nominator: string,
    @Param('start') start: number,
    @Param('end') end: number
  ) {
    return await this.service.getNominatorRewardPointsInBlockRange(nominator, start, end);
  }

  @Get('account/:account')
  async getAccountRewardPointsInDefaultCircle(@Param('account') account: string) {
    return await this.service.getAccountRewardPointsInDefaultCircle(account);
  }
}
