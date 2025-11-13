import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigurationService } from '@trn-staking-dashboard-api/configuration';
import { Staker, StakerDocument } from '@trn-staking-dashboard-api/database-schema';
import { Model } from 'mongoose';
import { TConfigSchema } from '../config';
import { requestWithRetry } from '../utils/request-retry';
import request, { gql } from 'graphql-request';

@Injectable()
export class StakerService {
  private readonly logger = new Logger(StakerService.name);

  private indexerGraphQLUrl: string;
  constructor(
    private configService: ConfigurationService<TConfigSchema>,
    @InjectModel(Staker.name)
    private stakerModel: Model<StakerDocument>
  ) {
    this.indexerGraphQLUrl = this.configService.get('indexer.graphqlUrl') as string;
  }

  async getNextStakerChangeByAccountAndEraIndex(account: string, eraIndex: number) {
    this.logger.debug(`getNextStakerChangeByAccountAndEraIndex: ${account} ${eraIndex}`);
    const result = await this.stakerModel
      .findOne({
        account,
        eraIndex: { $gt: eraIndex },
      })
      .sort({ eraIndex: 1 });
    return result;
  }

  getStakersQuery(eraIndex: number) {
    //TODO: pagination
    return gql`
      query {
        stakers(
          limit: 1000,
          where: { eraIndex_eq: ${eraIndex}  }) {
            stash
            eraIndex
            stakerType
            totalStake
            parentStash
          }
      }
    `;
  }

  async getStakers(eraIndex: number) {
    const data = await requestWithRetry(
      request(this.indexerGraphQLUrl, this.getStakersQuery(eraIndex)),
      { retries: 10 }
    );
    return data['stakers'];
  }

  async upsertStakersWithEraIndex(eraIndex: number) {
    const stakers = await this.getStakers(eraIndex);
    await this.stakerModel.bulkWrite(
      stakers.map((s) => {
        return {
          updateOne: {
            filter: {
              eraIndex,
              account: s.stash,
              type: s.stakerType.toLowerCase(),
              validatorStash: s.parentStash,
            },
            update: {
              account: s.stash,
              type: s.stakerType.toLowerCase(),
              eraIndex,
              totalStake: s.totalStake,
              validatorStash: s.parentStash,
            },
            upsert: true,
          },
        };
      })
    );
  }
}
