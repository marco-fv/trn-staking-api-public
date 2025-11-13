import { Injectable } from '@nestjs/common';
import { ConfigurationService } from '@trn-staking-dashboard-api/configuration';
import { TConfigSchema } from '../config';
import { getAddress } from 'ethers';
import { ChainApiService } from '@trn-staking-dashboard-api/chain-api';
import { InjectModel } from '@nestjs/mongoose';
import {
  GenesisValidator,
  GenesisValidatorDocument,
} from '@trn-staking-dashboard-api/database-schema';
import { Model } from 'mongoose';
import request, { gql } from 'graphql-request';

@Injectable()
export class GenesisService {
  private indexerGraphQLUrl: string;
  constructor(
    private configService: ConfigurationService<TConfigSchema>,
    @InjectModel(GenesisValidator.name)
    private genesisValidatorModel: Model<GenesisValidatorDocument>,
    private chainApiService: ChainApiService,
  ) {
    this.indexerGraphQLUrl = this.configService.get('indexer.graphqlUrl') as string;
  }
 
  //TODO: this function needs to be called once before reward points calcuation starts
  async fetchGenesisValidators() {
    const validators = (await this.fetchValidatorsInSession()) as string[];
    const r = await Promise.all(
      (validators || []).map((v) => this.checkIfValidatorHasBonded(getAddress(v)))
    );
    const genesisValidators = r.filter((v) => !v.hasBonded).map((v) => v.validator);

    for (const v of genesisValidators) {
      const locks = (await this.checkStakingLedger(v)) as any;

      await this.genesisValidatorModel.updateOne(
        {
          stash: v,
        },
        {
          stash: v,
          lockedBalance: locks.map((l) => l.amount).reduce((a, b) => a + b, 0),
        },
        { upsert: true }
      );
    }
  }

  async checkStakingLedger(stash: string) {
    const locks = await this.chainApiService.Api.query.balances.locks(stash);
    return locks.toJSON();
  }

  async fetchValidatorsInSession() {
    const result = await this.chainApiService.Api.query.session.validators();
    return result.toJSON();
  }

  async checkIfValidatorHasBonded(stash: string) {
    const query = gql`
    query {
      bondeds(
        limit: 3000,
        where: { stash_eq: "${stash}" }) {
        blockNumber
        stash
        amount
      }
    }
  `;
    const hasBonded = await request(this.indexerGraphQLUrl, query);
    return { validator: stash, hasBonded: hasBonded['bondeds']?.length > 0 };
  }
}
