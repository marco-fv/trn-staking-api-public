import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Era, EraDocument } from '@trn-staking-dashboard-api/database-schema';
import { ConfigurationService } from '@trn-staking-dashboard-api/configuration';
import { TConfigSchema } from '../config';
import { request, gql } from 'graphql-request';
import { requestWithRetry } from '../utils/request-retry';

@Injectable()
export class EraService {
  private readonly logger = new Logger(EraService.name);
  private readonly numbersPerPage = 100;

  private indexerGraphQLUrl: string;

  constructor(
    private configService: ConfigurationService<TConfigSchema>,
    @InjectModel(Era.name)
    private eraModel: Model<EraDocument>
  ) {
    this.indexerGraphQLUrl = this.configService.get('indexer.graphqlUrl') as string;
  }

  getActiveErasQuery(limit = this.numbersPerPage, offset = 0) {
    return gql`
      query {
        activeEras(limit: ${limit}, offset: ${offset}, orderBy: [eraIndex_ASC]) {
          eraIndex
          blockNumber
        }
      }
    `;
  }

  getActiveErasCountQuery() {
    return gql`
      query {
        activeErasConnection(first: 1, orderBy: [eraIndex_ASC]) {
          totalCount
        }
      }
    `;
  }

  async getActiveErasCountTotal() {
    const result = await requestWithRetry(
      request(this.indexerGraphQLUrl, this.getActiveErasCountQuery()),
      {
        retries: 10,
      }
    );
    return result['activeErasConnection']['totalCount'] as number;
  }

  async getActiveEras(limit = this.numbersPerPage, offeset = 0) {
    const result = await requestWithRetry(
      request(this.indexerGraphQLUrl, this.getActiveErasQuery(limit, offeset)),
      {
        retries: 10,
      }
    );
    return result['activeEras'];
  }

  async calculateEraFromSessionEvents() {
    const total = await this.getActiveErasCountTotal();
    this.logger.debug(`Total active eras: ${total}`);
    const data = [];
    const pages =
      total % this.numbersPerPage > 0
        ? Math.floor(total / this.numbersPerPage) + 1
        : Math.floor(total / this.numbersPerPage);

    for (let i = 0; i < pages; i++) {
      const eras = await this.getActiveEras(this.numbersPerPage, i * this.numbersPerPage);

      data.push(...eras);
    }

    this.logger.debug(`Era data: ${data.length}`);
    let startBlock = 0;
    let endBlock = 0;
    for (let i = 0; i < data.length; i++) {
      const current = data[i];
      startBlock = current.blockNumber;
      if (data.length === i + 1) {
        endBlock = -1;
      } else {
        const nextEra = data[i + 1];
        endBlock = nextEra.blockNumber - 1;
      }

      await this.eraModel.updateOne(
        { eraIndex: current.eraIndex },
        { startBlock, endBlock },
        { upsert: true }
      );
    }
  }

  async getEraIndexByBlockNumber(blockNumber: number) {
    const era = await this.eraModel.findOne({
      startBlock: { $lte: blockNumber },
      endBlock: { $gte: blockNumber },
    });
    if (!era) {
      // this means the block is in a new era
      this.logger.debug(`Era not found for block number ${blockNumber}`);
      const currentActiveEra = await this.eraModel.findOne({
        startBlock: { $lte: blockNumber },
        endBlock: -1,
      });
      this.logger.debug(`Current active era: ${currentActiveEra.eraIndex}`);
      return currentActiveEra.eraIndex;
    }
    return era.eraIndex;
  }

  async getEraByIndex(eraIndex: number) {
    const era = await this.eraModel.findOne({ eraIndex });
    return era;
  }

  async fetchLatestFinishedEra() {
    const eras = await this.eraModel.find({ endBlock: { $ne: -1 } }).sort({ eraIndex: -1 });
    this.logger.debug(`Latest finished era: ${eras[0].eraIndex}`);
    return eras.length > 0 ? eras[0] : null;
  }

  async fetchCurrentActiveEra() {
    const era = await this.eraModel.findOne({ endBlock: -1 }).sort({ eraIndex: -1 });
    return era;
  }
}
