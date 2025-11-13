import {
  appConfig,
  chainConfig,
  cronConfig,
  indexerConfig,
  mongodbConfig,
  stakingConfig,
  TAppConfig,
  TChainConfig,
  TCronConfig,
  TIndexerConfig,
  TMongodbConfig,
  TStakingConfig,
} from '@trn-staking-dashboard-api/configuration';
import convict from 'convict';

export interface TConfigSchema {
  app: TAppConfig;
  mongodb: TMongodbConfig;
  cron: TCronConfig;
  indexer: TIndexerConfig;
  chain: TChainConfig;
  staking: TStakingConfig;
}

export const ConfigSchema: convict.Schema<TConfigSchema> = {
  ...appConfig,
  ...mongodbConfig,
  ...cronConfig,
  ...indexerConfig,
  ...chainConfig,
  ...stakingConfig,
};
