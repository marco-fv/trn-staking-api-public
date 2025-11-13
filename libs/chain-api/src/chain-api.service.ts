import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';

import { ConfigurationService } from '@trn-staking-dashboard-api/configuration';
import { ApiPromise, WsProvider } from '@polkadot/api';

import { TChainApiConfigSchema } from './config';

@Injectable()
export class ChainApiService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ChainApiService.name);

  private chainEndpoint: string;
  private api: ApiPromise | undefined;

  constructor(private readonly configService: ConfigurationService<TChainApiConfigSchema>) {
    this.chainEndpoint = this.configService.get('chain.endpoint') as string;
  }

  async onModuleInit() {
    // this.logger.debug('onModuleInit');
    // this.InitChainApi();
  }

  async onModuleDestroy() {
    this.logger.debug('onModuleDestroy');
    this.logger.debug('Disconnecting Chain Api Provider');
    if (this.api?.isConnected) {
      await this.api?.disconnect();
    }
  }

  async InitChainApi() {
    this.logger.debug('Initializing chain API connection');
    const wsProvider = new WsProvider(this.chainEndpoint);
    this.api = await ApiPromise.create({ provider: wsProvider });
    await this.api.isReady;
    this.logger.debug('Chain api is ready');
  }

  public async connect() {
    this.logger.debug('Chain api is not connected, reconnecting');
    await this.InitChainApi();
  }

  public get Api() {
    return this.api;
  }

  public async disconnect() {
    await this.api?.disconnect();
  }
}
