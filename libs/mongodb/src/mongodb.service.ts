import { Injectable } from '@nestjs/common';
import { MongooseModuleOptions, MongooseOptionsFactory } from '@nestjs/mongoose';

import { ConfigurationService } from '@trn-staking-dashboard-api/configuration';
import uniqueValidator from 'mongoose-unique-validator';

import { TMongodbConfigSchema } from './config';
import { ConnectOptions } from 'mongoose';

@Injectable()
export class MongodbService implements MongooseOptionsFactory {
  constructor(private readonly configService: ConfigurationService<TMongodbConfigSchema>) {}
  createMongooseOptions(): MongooseModuleOptions {
    const uri: string = this.configService.get('mongodb.uri') as string;
    if (!uri) {
      throw new Error('MongoDB URI is not defined');
    }

    return {
      uri,
      useNewUrlParser: true,
      useUnifiedTopology: true,
      connectionFactory: (connection: any) => {
        connection.plugin(uniqueValidator);
        return connection;
      },
    } as ConnectOptions;
  }
}
