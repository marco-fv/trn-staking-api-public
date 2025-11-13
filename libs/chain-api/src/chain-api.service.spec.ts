import { Test, TestingModule } from '@nestjs/testing';

import { ChainApiService } from './chain-api.service';

describe('ChainApiService', () => {
  let service: ChainApiService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ChainApiService],
    }).compile();

    service = module.get<ChainApiService>(ChainApiService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
