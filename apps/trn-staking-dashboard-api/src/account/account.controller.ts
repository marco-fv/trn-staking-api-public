import { Controller, Get, Param } from '@nestjs/common';
import { AccountService } from './account.service';

@Controller('accounts')
export class AccountController {
  constructor(private readonly service: AccountService) {}

  @Get(':account/reward')
  async getAccountRewardInACycle(@Param('account') account: string) {
    return await this.service.getAccountRewardInACycle(account);
  }

  @Get(':account/ledger')
  async getAccountLedgerOfLastActiveEra(@Param('account') account: string) {
    return await this.service.getAccountLedgerOfLastActiveEra(account);
  }

  @Get(':account/ledger/:endBlock')
  async getAccountLedgerByEndBlock(
    @Param('account') account: string,
    @Param('endBlock') endBlock: number
  ) {
    return await this.service.getAccountLedgerByEndBlock(account, endBlock);
  }

  //get user's effective balance of latest era in current reward circle
  @Get(':account/effective-balance')
  async getLatestUserEffectiveBalance(@Param('account') account: string) {
    return await this.service.getLatestUserEffectiveBalance(account);
  }
}
