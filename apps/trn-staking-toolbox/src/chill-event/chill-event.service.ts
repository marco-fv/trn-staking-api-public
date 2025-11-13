import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigurationService } from '@trn-staking-dashboard-api/configuration';
import { ChillEvent, ChillEventDocument } from '@trn-staking-dashboard-api/database-schema';
import { TConfigSchema } from '../config';
import { Model } from 'mongoose';
import request, { gql } from 'graphql-request';
import { requestWithRetry } from '../utils/request-retry';
import { EraService } from '../era/era.service';

@Injectable()
export class ChillEventService {
  private readonly logger = new Logger(ChillEventService.name);

  private indexerGraphQLUrl: string;
  constructor(
    private configService: ConfigurationService<TConfigSchema>,
    @InjectModel(ChillEvent.name)
    private chillModel: Model<ChillEventDocument>,
    private eraService: EraService
  ) {
    this.indexerGraphQLUrl = this.configService.get('indexer.graphqlUrl') as string;
  }

  public async getChilledEventInBlockRange(account: string, startBlock: number, endBlock: number) {
    const chilledEvents = await this.chillModel
      .find({
        account,
        blockNumber: { $gte: startBlock, $lte: endBlock },
      })
      .sort({ blockNumber: 1 });

    return chilledEvents.map((e) => ({
      account: e.account,
      blockNumber: e.blockNumber,
      eraIndex: e.eraIndex,
    }));
  }

  public async upsertChillEvents(endBlock: number) {
    const chillEvents = await this.getChillEvents(endBlock);

    const data = await Promise.all(
      chillEvents.map(async (s) => {
        const eraIndex = await this.eraService.getEraIndexByBlockNumber(s.blockNumber);
        return {
          account: s.stash,
          blockNumber: s.blockNumber,
          eraIndex,
        };
      })
    );

    await this.chillModel.bulkWrite(
      data.map((s) => {
        return {
          updateOne: {
            filter: {
              account: s.account,
              blockNumber: s.blockNumber,
              eraIndex: s.eraIndex,
            },
            update: {
              account: s.account,
              blockNumber: s.blockNumber,
              eraIndex: s.eraIndex,
            },
            upsert: true,
          },
        };
      })
    );
  }

  async getChillEvents(endBlock: number) {
    this.logger.debug('Fetching chill events from GraphQL');
    const chillEvents = [];
    const data = await requestWithRetry(
      request(this.indexerGraphQLUrl, this.getChillEventsQuery(endBlock)),
      { retries: 10 }
    );
    chillEvents.push(...data['chilledsConnection'].edges.map((e) => e.node));
    this.logger.debug(`Fetched ${chillEvents.length} chill events from GraphQL`);
    if (data['chilledsConnection']['pageInfo']['hasNextPage']) {
      this.logger.debug('Fetching more chill events from GraphQL');
      let nextCursor = data['chilledsConnection']['pageInfo']['endCursor'];
      let hasNextPage = data['chilledsConnection']['pageInfo']['hasNextPage'];
      while (hasNextPage) {
        const data = await requestWithRetry(
          request(
            this.indexerGraphQLUrl,
            this.getChillEventsQueryByNextCursor(nextCursor, endBlock)
          ),
          { retries: 10 }
        );
        nextCursor = data['chilledsConnection']['pageInfo']['endCursor'];
        hasNextPage = data['chilledsConnection']['pageInfo']['hasNextPage'];
        chillEvents.push(...data['chilledsConnection'].edges.map((e) => e.node));
      }
    }
    return chillEvents;
  }

  private getChillEventsQuery(endBlock: number) {
    return gql`
      query {
        chilledsConnection(first: 10,
        where: {
          blockNumber_lte: ${endBlock}
        },
         orderBy: [blockNumber_ASC]) {
          edges {
            node {
              stash
              blockNumber
            }
          }
          pageInfo {
            hasNextPage
            startCursor
            endCursor
          }
          totalCount
        }
      }
    `;
  }
  private getChillEventsQueryByNextCursor(cursor: string, endBlock: number) {
    return gql`
      query {
        chilledsConnection(first: 10,
        where: {
          blockNumber_lte: ${endBlock}
        },
        after: "${cursor}", orderBy: [blockNumber_ASC]) {
          edges {
            node {
              stash
              blockNumber
            }
          }
          pageInfo {
            hasNextPage
            startCursor
            endCursor
          }
          totalCount
        }
      }
    `;
  }
}
