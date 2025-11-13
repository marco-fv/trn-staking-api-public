import {
  appConfig,
  corsConfig,
  mongodbConfig,
  TAppConfig,
  TCorsConfig,
  TMongodbConfig,
} from '@trn-staking-dashboard-api/configuration';
import convict from 'convict';

export interface TConfigSchema {
  app: TAppConfig;
  mongodb: TMongodbConfig;
  cors: TCorsConfig;
}

export const ConfigSchema: convict.Schema<TConfigSchema> = {
  ...appConfig,
  ...mongodbConfig,
  ...corsConfig,
};
