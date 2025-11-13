import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { ConfigurationService } from '@trn-staking-dashboard-api/configuration';
import { CronJob } from 'cron';
import { TConfigSchema } from './config';
import { EraService } from './era/era.service';
import { LedgerService } from './ledger/ledger.service';
import { RewardPointsService } from './reward-points/reward-points.service';
import { RewardCircleService } from './reward-circle/reward-circle.service';
import { ChainApiService } from '@trn-staking-dashboard-api/chain-api';
import { StakerService } from './staker/staker.service';
import { HttpService } from '@nestjs/axios';
import { catchError, firstValueFrom } from 'rxjs';
import { PriceService } from './price/price.service';
import { AxiosError } from 'axios';
import { ChillEventService } from './chill-event/chill-event.service';

@Injectable()
export class AppService implements OnModuleInit {
  private readonly logger = new Logger(AppService.name);
  private calculateWorkPointsCron: string;
  private rewardCircleThreshold: number;
  private fetchVortexCron: string;
  private vortexBaseUrl: string;
  private apiKey: string;
  constructor(
    private configService: ConfigurationService<TConfigSchema>,
    private schedulerRegistry: SchedulerRegistry,
    private chainApiService: ChainApiService,
    private eraService: EraService,
    private ledgerService: LedgerService,
    private rewardPointService: RewardPointsService,
    private rewardCircleService: RewardCircleService,
    private stakerService: StakerService,
    private priceService: PriceService,
    private chillEventService: ChillEventService,
    private httpService: HttpService
  ) {
    this.calculateWorkPointsCron = this.configService.get('cron.calculateWorkPointsCron') as string;
    this.rewardCircleThreshold = this.configService.get('staking.rewardCircle') as number;
    this.fetchVortexCron = this.configService.get('cron.fetchVortexCron') as string;
    this.vortexBaseUrl = this.configService.get('staking.vortexBaseUrl') as string;
    this.apiKey = this.configService.get('staking.vortexApiToken') as string;
  }

  onModuleInit() {
    this.runJob();
    this.runFetchVortexJob();
  }

  async runFetchVortexJob() {
    const task = new CronJob(this.fetchVortexCron, async () => {
      await this.fetchVortex();
    });

    this.schedulerRegistry.addCronJob('runFetchVortexJob', task);
    task.start();
  }

  async fetchVortex() {
    this.logger.debug('fetching vortex');
    try {
      const rootDecimal = 6;
      const rootReward = await this.priceService.getCurrentRewardCircleTotalRootReward();

      const bootstrapRoot = String(rootReward / 10 ** rootDecimal);
      this.logger.debug('BOOTSTRAP_ROOT: ', bootstrapRoot);
      const postData = {
        BOOTSTRAP_ROOT: bootstrapRoot,
      };
      const { data } = await firstValueFrom(
        this.httpService
          .post<{ staker_pool: string; validator_pool: string }>(
            `${this.vortexBaseUrl}/vortex`,
            postData,
            {
              headers: {
                'X-Api-Key': this.apiKey,
              },
            }
          )
          .pipe(
            catchError((error: AxiosError) => {
              this.logger.error(error.response.data);
              throw 'An error happened!';
            })
          )
      );
      if (data?.staker_pool && data?.validator_pool) {
        this.priceService.saveVortext(data);
      }
    } catch (error) {
      this.logger.error(error);
    }
  }

  async runJob() {
    await this.startWorkPointCalculation();
    const task = new CronJob(this.calculateWorkPointsCron, async () => {
      await this.startWorkPointCalculation();
    });

    this.schedulerRegistry.addCronJob('runJob', task);
    task.start();
  }

  async startWorkPointCalculation() {
    await this.chainApiService.connect();
    //TODO: check if genesis validators are already fetched and configured
    this.logger.log('Started Running startWorkPointCalculation');

    // TODO: check if reward circle has reached 90 eras by checking startEraIndex in Reward-Circle collection
    // If yes, then start the calculation at the end
    try {
      const currentRC = await this.rewardCircleService.getCurrentRewardCircle();
      if (!currentRC) {
        this.logger.log('No reward circle found, please configure the reward circle first');
        return;
      }

      await this.eraService.calculateEraFromSessionEvents();

      this.logger.log('Updated all eras');
    } catch (e) {
      this.logger.error(e.message);
      this.logger.log('Failed to update eras, calculation will be skipped');
      return;
    }

    //update validators and nominators
    await this.fetchValidatorAndNominators();

    const {
      eraIndex: latestFinishedEraIndex,
      startBlock,
      endBlock,
    } = await this.eraService.fetchLatestFinishedEra();

    //fetch chilled event
    await this.fetchChilledEvent(endBlock);

    this.logger.log(
      `The latest finished era: ${latestFinishedEraIndex} startBlock: ${startBlock}, endBlock: ${endBlock}`
    );

    const eraRewardCircle = await this.rewardCircleService.getCurrentRewardCircle();

    this.logger.log(`Current reward circle: ${eraRewardCircle}`);

    if (!eraRewardCircle) {
      this.logger.log(
        'There is no reward circle configured. Please configure the reward circle first.'
      );
      return;
    }

    if (latestFinishedEraIndex < eraRewardCircle.startEraIndex) {
      this.logger.log(
        `Era index: ${latestFinishedEraIndex} is less than start era index: ${eraRewardCircle.startEraIndex}. \n There is no need to calculate work points for this era.`
      );
      return;
    }

    // this.logger.log(`The latest finished era: ${latestFinishedEraIndex}`);

    const gap =
      Math.floor(
        (latestFinishedEraIndex - eraRewardCircle.startEraIndex + 1) / this.rewardCircleThreshold
      ) +
      ((latestFinishedEraIndex - eraRewardCircle.startEraIndex + 1) % this.rewardCircleThreshold);

    // this.logger.log(`The reward threshold is: ${this.rewardCircleThreshold} eras.`);
    // this.logger.log(`The gap circle between ${eraRewardCircle.startBlock}-${endBlock} is: ${gap}`);
    // this.logger.log(
    //   `The current reward circle start era index is: ${eraRewardCircle.startEraIndex}`
    // );
    // this.logger.log(
    //   `So there are ${latestFinishedEraIndex - eraRewardCircle.startEraIndex} eras to calculate.`
    // );

    for (let i = 0; i < gap; i++) {
      const startEraIndex = eraRewardCircle.startEraIndex + i * this.rewardCircleThreshold;
      let endEraIndex = startEraIndex + this.rewardCircleThreshold - 1;

      if (startEraIndex > latestFinishedEraIndex) {
        // this.logger.log(
        //   `The start era ${startEraIndex} is greater than the latest finished era index: ${latestFinishedEraIndex}.`
        // );
        await this.rewardCircleService.checkIfRewardCircleReachesThresholdAndUpdateCurrentEra(
          latestFinishedEraIndex
        );
        break;
      }
      const startEra = await this.eraService.getEraByIndex(startEraIndex);
      const endEra = await this.eraService.getEraByIndex(endEraIndex);
      const currentActiveEra = await this.eraService.fetchCurrentActiveEra();

      if (!currentActiveEra) {
        // this.logger.log(
        //   `There is no active era. Please check the chain api if it is working properly.`
        // );
        return;
      }

      let endEraEndBlock = endEra && endEra.endBlock !== -1 ? endEra.endBlock : endBlock;

      if (currentActiveEra.eraIndex <= endEraIndex) {
        endEraEndBlock = endBlock;
        endEraIndex = latestFinishedEraIndex;
      }

      // this.logger.log(
      //   `Start calculating working points for era index: ${startEraIndex} to end era index: ${endEraIndex}`
      // );

      await this.calculateWorkPointsInARewardCircle(
        startEraIndex,
        eraRewardCircle.startBlock,
        endEraIndex,
        startEra.startBlock,
        endEraEndBlock
      );
    }

    this.logger.debug('disconnecting from chain api for releasing resources');
    await this.chainApiService.disconnect();
    this.logger.log('Finished Running startWorkPointCalculation');
  }

  private async fetchChilledEvent(endBlock: number) {
    await this.chillEventService.upsertChillEvents(endBlock);
  }

  private async fetchValidatorAndNominators() {
    const { eraIndex: latestFinishedEraIndex } = await this.eraService.fetchLatestFinishedEra();
    for (let i = 1; i <= latestFinishedEraIndex; i++) {
      await this.stakerService.upsertStakersWithEraIndex(i);
    }
  }

  private async calculateWorkPointsInARewardCircle(
    rewardCircleStartEraIndex: number,
    rewardCircleStartBlock: number,
    eraIndex: number,
    startBlock: number,
    endBlock: number
  ) {
    // TBC: if we start run this from the first era of the reward cirlce, we will only need to fetch one era's reward points
    // otherwise, we will need to fetch all the eras' reward points from the start era of the reward circle
    for (let i = rewardCircleStartEraIndex; i <= eraIndex; i++) {
      // we need to fetch all the eras' reward points from the start era of the reward circle
      // if there are data of era, it will be skipped in the fetchAndSaveEraRewardPoints function
      // this.logger.log(`Start calculating reward points for era: ${i}`);
      await this.rewardPointService.fetchAndSaveEraRewardPoints(i, this.chainApiService.Api);
    }

    // As the balance change can affect the final balance calculation,
    // the balance calculation needs to start from block 0 every time.
    // this.logger.log(`Start calculating account balance since block 0 to ${endBlock}`);
    await this.ledgerService.calculateBalance(0, endBlock);

    // // This is based on the above step that calculate the balance changes from block 0 to endBlock
    // // So that the ledger can be calculated between any two blocks.
    for (let i = 0; i <= eraIndex; i++) {
      // we need to fetch all the eras' reward points from the start era of the reward circle
      const era = await this.eraService.getEraByIndex(i);
      // this.logger.log(
      //   `Start calculating account ledger between startBlock: ${era.startBlock}, endBlock: ${era.endBlock}`
      // );
      await this.ledgerService.calculateAccountLedgers(era.startBlock, era.endBlock);
    }

    // This is based on the balance step
    // so that the effective balance can be calculated
    // between start block of reward circle to recent finished era'e end block.
    // this.logger.log(
    //   `Start calculating effective balance between startBlock: ${startBlock}, endBlock: ${endBlock}`
    // );
    //Effective balance needs to use reward circle start era index and current end era index
    await this.ledgerService.calculateEffectiveBalanceV3(rewardCircleStartBlock, endBlock);

    await this.rewardCircleService.checkIfRewardCircleReachesThresholdAndUpdateCurrentEra(eraIndex);
  }
}