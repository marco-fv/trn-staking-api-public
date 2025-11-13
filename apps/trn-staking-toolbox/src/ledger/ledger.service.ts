import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigurationService } from '@trn-staking-dashboard-api/configuration';
import { requestWithRetry } from '../utils/request-retry';
import {
  EraDocument,
  GenesisValidator,
  Ledger,
  Transaction,
  TransactionDocument,
  GenesisValidatorDocument,
  LedgerDocument,
  Balance,
  EffectiveBalance,
  BalanceDocument,
  EffectiveBalanceDocument,
  Era,
  StakerDocument,
  Staker,
  RewardDocument,
  Reward,
} from '@trn-staking-dashboard-api/database-schema';
import { TConfigSchema } from '../config';
import { Model } from 'mongoose';
import request, { gql } from 'graphql-request';
import { ChillEventService } from '../chill-event/chill-event.service';
import { StakerService } from '../staker/staker.service';
import { RewardCircleService } from '../reward-circle/reward-circle.service';

@Injectable()
export class LedgerService {
  private readonly logger = new Logger(LedgerService.name);

  private indexerGraphQLUrl: string;
  constructor(
    private configService: ConfigurationService<TConfigSchema>,
    @InjectModel(Era.name)
    private eraModel: Model<EraDocument>,
    @InjectModel(Staker.name)
    private stakerModel: Model<StakerDocument>,
    @InjectModel(Balance.name)
    private balanceModel: Model<BalanceDocument>,
    @InjectModel(GenesisValidator.name)
    private genesisValidatorModel: Model<GenesisValidatorDocument>,
    @InjectModel(Ledger.name)
    private ledgerModel: Model<LedgerDocument>,
    @InjectModel(Transaction.name)
    private transactionModel: Model<TransactionDocument>,
    @InjectModel(EffectiveBalance.name)
    private effectiveBalanceModel: Model<EffectiveBalanceDocument>,
    @InjectModel(Reward.name)
    private rewardModel: Model<RewardDocument>,
    private chillEventService: ChillEventService,
    private stakerService: StakerService,
    private rewardCircleService: RewardCircleService
  ) {
    this.indexerGraphQLUrl = this.configService.get('indexer.graphqlUrl') as string;
  }

  async calculateBalance(startBlock: number, endBlock: number) {
    // as the balance needs to be calculate from 0 to end block
    // this will remove all balances between start and end block
    await this.balanceModel.deleteMany({});

    //unbonded here means withdrawn
    const { bonded, unbonded } = await this.fetchBondedAndWithdrawn(startBlock, endBlock);

    const genesisBonded = await this.addGenesisValidatorToBonded(startBlock);
    const allBonded = [...genesisBonded, ...bonded];
    const mergedRecord = await this.mergeBondedAndUnbonded(allBonded, unbonded);

    const report = await this.generateOngoingReport(mergedRecord);

    const accounts = Object.keys(report);

    for (const account of accounts) {
      const { transactions } = report[account];
      const balance = await this.calculateUserBalance(transactions, endBlock);
      report[account].balance = balance;
    }

    await this.saveTransactions(report);
    await this.saveBalances(report);
  }

  // Run this once a day / per ear
  async calculateAccountLedgers(startBlock: number, endBlock: number) {
    const existingLedgersToEndBlock = await this.ledgerModel.find({ blockNumber: endBlock });

    if (existingLedgersToEndBlock.length > 0) {
      this.logger.log(`Ledger already calculated for end block ${endBlock}`);
      return;
    }

    //unbonded here means withdrawn
    const { bonded, unbonded } = await this.fetchBondedAndWithdrawn(startBlock, endBlock);

    const genesisBonded = await this.addGenesisValidatorToBonded(startBlock);
    const allBonded = [...genesisBonded, ...bonded];

    await this.generateLedgeAndSave(allBonded, unbonded, startBlock, endBlock);
  }

  getStakerRate(type: string) {
    switch (type) {
      case 'validator':
        return 0.0739;
      case 'nominator':
        return 0.0492;
      default:
        return 0.0246;
    }
  }

  async calculateOneAccountBalance(circleStartBlock: number, circleEndBlock: number, data: any) {
    const effectiveBalance = [];

    let lastBalance = data[data.length - 1].balance;
    for (let i = data.length - 1; i >= 0; i--) {
      const { account, startBlock, endBlock, balance } = data[i];
      this.logger.debug(`${i} - ${account} ${startBlock} ${endBlock} ${balance} ${lastBalance}`);
      let record = {};
      if (balance < lastBalance) {
        // balance is less than last balance, it means there is a deposit
        lastBalance = balance;
        const effectiveEras = await this.eraModel.count({
          $and: [
            { startBlock: { $gte: startBlock } },
            { endBlock: { $lte: endBlock } },
            { endBlock: { $ne: -1 } },
          ],
        });
        record = {
          account,
          balance: balance,
          effectiveBalance: lastBalance,
          // effectiveBlocks: effecitveEndBlockCusor - circleStartBlock + 1,
          effectiveEras: effectiveEras + 1,
          endBlock: endBlock,
          startBlock: startBlock,
        };
      } else {
        // balance is greater or equal to last balance, it means there is a withdraw
        // use the last balance as the effective balance
        const effectiveEras = await this.eraModel.count({
          $and: [
            { startBlock: { $gte: startBlock } },
            { endBlock: { $lte: endBlock } },
            { endBlock: { $ne: -1 } },
          ],
        });
        record = {
          account,
          balance: balance,
          effectiveBalance: lastBalance,
          // effectiveBlocks: effecitveEndBlockCusor - circleStartBlock + 1,
          effectiveEras: effectiveEras + 1,
          endBlock: endBlock,
          startBlock: startBlock,
        };
      }

      const staker = await this.getStakerByBlock(account, circleEndBlock);

      const rate = this.getStakerRate(staker?.type || 'staker');
      effectiveBalance.push({
        ...record,
        rate,
        type: staker?.type || 'staker',
      });
    }

    const chilledEventCheckedBalance = await this.checkStakersRoles(effectiveBalance);

    return this.sortByStartBlockAsc(chilledEventCheckedBalance);
  }

  async checkStakersRoles(oneAccountEffectiveBalance: any) {
    const currentRewardCircle = await this.rewardCircleService.getCurrentRewardCircle();
    const currentRewardCircleStartBlock = currentRewardCircle.startBlock;

    const erasInCurrentRewardCircle = await this.eraModel
      .find({
        startBlock: { $gte: currentRewardCircleStartBlock },
        endBlock: { $ne: -1 },
      })
      .sort({ eraIndex: 1 });
    const stakersInCurrentRewardCircle = await this.stakerModel.find({
      account: oneAccountEffectiveBalance[0].account,
      eraIndex: { $gte: erasInCurrentRewardCircle[0].eraIndex },
    });

    const oneAccountEffectiveBalanceWithRole = [];
    for (const eb of oneAccountEffectiveBalance) {
      oneAccountEffectiveBalanceWithRole.push(
        ...this.calculateOneBlockRange(eb, erasInCurrentRewardCircle, stakersInCurrentRewardCircle)
      );
    }
    return oneAccountEffectiveBalanceWithRole;
  }

  calculateOneBlockRange(
    effectiveBalance: any,
    erasInCurrentRewardCircle: any,
    stakersInCurrentRewardCircle: any
  ) {
    const results = [];
    //loop through each era
    for (const era of erasInCurrentRewardCircle) {
      const stakerInEra = stakersInCurrentRewardCircle.find((s) => s.eraIndex === era.eraIndex);
      //check if era is covered by effective balance
      if (
        (effectiveBalance.startBlock < era.startBlock &&
          effectiveBalance.endBlock < era.startBlock) ||
        effectiveBalance.startBlock > era.endBlock
      ) {
        this.logger.debug(`no role in era ${era.eraIndex}`);
        continue;
      }

      if (stakerInEra) {
        // means it has role in this era
        const item = this.calculateIfStakerInEra(stakerInEra, effectiveBalance, era);
        // if (effectiveBalance.account === '0xfFFFfffF0000000000000000000000000000128e') {
        //   console.log('staker in era result', stakerInEra, results, item);
        // }
        if (item) {
          results.push(item);
        }
        continue;
      } else if (
        effectiveBalance.startBlock <= era.startBlock &&
        effectiveBalance.endBlock >= era.endBlock
      ) {
        const item = {
          ...effectiveBalance,
          type: 'staker',
          effectiveEras: this.getEffectiveEras(
            era.startBlock,
            era.endBlock,
            era.endBlock - era.startBlock + 1
          ),
          rate: this.getStakerRate('staker'),
          effectiveBlocks: era.endBlock - era.startBlock + 1,
          startBlock: era.startBlock,
          endBlock: era.endBlock,
        };
        this.logger.debug(`item`, item);
        results.push(item);
        continue;
      } else if (
        effectiveBalance.startBlock <= era.startBlock &&
        effectiveBalance.endBlock <= era.endBlock
      ) {
        const item = {
          ...effectiveBalance,
          type: 'staker',
          effectiveEras: this.getEffectiveEras(
            era.startBlock,
            effectiveBalance.endBlock,
            era.endBlock - era.startBlock + 1
          ),
          rate: this.getStakerRate('staker'),
          effectiveBlocks: effectiveBalance.endBlock - era.startBlock + 1,
          startBlock: era.startBlock,
          endBlock: effectiveBalance.endBlock,
        };
        this.logger.debug(`item`, item);
        results.push(item);
        continue;
      } else if (
        effectiveBalance.startBlock >= era.startBlock &&
        effectiveBalance.startBlock <= era.endBlock &&
        effectiveBalance.endBlock <= era.endBlock
      ) {
        const item = {
          ...effectiveBalance,
          type: 'staker',
          effectiveEras: this.getEffectiveEras(
            effectiveBalance.startBlock,
            effectiveBalance.endBlock,
            era.endBlock - era.startBlock + 1
          ),
          rate: this.getStakerRate('staker'),
          effectiveBlocks: effectiveBalance.endBlock - effectiveBalance.startBlock + 1,
          startBlock: effectiveBalance.startBlock,
          endBlock: effectiveBalance.endBlock,
        };
        this.logger.debug(`item`, item);
        results.push(item);
        continue;
      } else if (
        effectiveBalance.startBlock >= era.startBlock &&
        effectiveBalance.startBlock <= era.endBlock &&
        effectiveBalance.endBlock > era.endBlock
      ) {
        const item = {
          ...effectiveBalance,
          type: 'staker',
          effectiveEras: this.getEffectiveEras(
            effectiveBalance.startBlock,
            era.endBlock,
            era.endBlock - era.startBlock + 1
          ),
          rate: this.getStakerRate('staker'),
          effectiveBlocks: era.endBlock - effectiveBalance.startBlock + 1,
          startBlock: effectiveBalance.startBlock,
          endBlock: era.endBlock,
        };
        this.logger.debug(`item`, item); 
        results.push(item);
        continue;
      } else {
        this.logger.debug(`no role in era ${era.eraIndex}`);
      }
    }
    return results;
  }

  private calculateIfStakerInEra(stakerInEra: any, effectiveBalance: any, era: any) {
    this.logger.debug(`staker in era ${stakerInEra}, era ${era}`);
    if (
      effectiveBalance.startBlock <= era.startBlock &&
      effectiveBalance.endBlock > era.startBlock &&
      effectiveBalance.endBlock < era.endBlock
    ) {
      // era start block is included effective balance block range
      const item = {
        ...effectiveBalance,
        type: stakerInEra.type,
        effectiveEras: this.getEffectiveEras(
          era.startBlock,
          effectiveBalance.endBlock,
          era.endBlock - era.startBlock + 1
        ),
        rate: this.getStakerRate(stakerInEra.type),
        effectiveBlocks: effectiveBalance.endBlock - era.startBlock,
        endBlock: effectiveBalance.endBlock,
        startBlock: era.startBlock,
      };
      this.logger.debug(`item`, item);
      return item;
    } else if (
      effectiveBalance.startBlock >= era.startBlock &&
      effectiveBalance.endBlock <= era.endBlock
    ) {
      // effective balance block range in era
      const item = {
        ...effectiveBalance,
        type: stakerInEra.type,
        effectiveEras: this.getEffectiveEras(
          effectiveBalance.startBlock,
          effectiveBalance.endBlock,
          era.endBlock - era.startBlock + 1
        ),
        rate: this.getStakerRate(stakerInEra.type),
        effectiveBlocks: effectiveBalance.endBlock - effectiveBalance.startBlock,
        endBlock: effectiveBalance.endBlock,
        startBlock: effectiveBalance.startBlock,
      };
      this.logger.debug(`item`, item);
      return item;
    } else if (
      effectiveBalance.startBlock >= era.startBlock &&
      effectiveBalance.startBlock < era.endBlock &&
      effectiveBalance.endBlock > era.endBlock
    ) {
      const item = {
        ...effectiveBalance,
        type: stakerInEra.type,
        effectiveEras: this.getEffectiveEras(
          effectiveBalance.startBlock,
          era.endBlock,
          era.endBlock - era.startBlock + 1
        ),
        rate: this.getStakerRate(stakerInEra.type),
        effectiveBlocks: era.endBlock - effectiveBalance.startBlock,
        endBlock: era.endBlock,
        startBlock: effectiveBalance.startBlock,
      };
      this.logger.debug(`item`, item);
      return item;
    } else if (
      effectiveBalance.startBlock <= era.startBlock &&
      effectiveBalance.endBlock >= era.endBlock
    ) {
      //this era is covered by effective balance
      const item = {
        ...effectiveBalance,
        type: stakerInEra.type,
        effectiveEras: this.getEffectiveEras(
          era.startBlock,
          era.endBlock,
          era.endBlock - era.startBlock + 1
        ),
        rate: this.getStakerRate(stakerInEra.type),
        effectiveBlocks: era.endBlock - era.startBlock + 1,
        endBlock: era.endBlock,
        startBlock: era.startBlock,
      };
      this.logger.debug(`item`, item);
      return item;
    } else {
      //not in era
      return null;
    }
  }

  getEffectiveEras(startBlock: number, endBlock: number, totalBlock: number) {
    return (endBlock - startBlock + 1) / totalBlock;
  }

  async getStakerByBlock(account: string, blockNumber: number) {
    const stakerEra = await this.eraModel.findOne({
      startBlock: { $lte: blockNumber },
      endBlock: { $gte: blockNumber },
    });
    const stakers = await this.stakerModel.find({
      account,
      eraIndex: stakerEra.eraIndex,
    });

    if (stakers.length > 1) {
      return stakers.find((s) => s.type === 'validator' || s.type === 'nominator');
    }

    return stakers[0] || null;
  }

  async calculateEffectiveBalanceV3(startBlock: number, endBlock: number) {
    const balances = await this.balanceModel.find({
      $and: [{ endBlock: { $gt: startBlock } }, { endBlock: { $lte: endBlock } }],
    });

    //group by account and sort by startBlock asc
    const groupedBalances = this.groupByAccount(balances);
    const effectiveUsersBalance = [];
    for (const account of Object.keys(groupedBalances)) {
      const data = this.sortByStartBlockAsc(groupedBalances[account]);
      const effectiveBalance = await this.calculateOneAccountBalance(startBlock, endBlock, data);

      effectiveUsersBalance.push(...effectiveBalance);
    }

    const totalEffectiveBlocks = endBlock - startBlock + 1;

    const effectiveBalanceWithReward = await Promise.all(
      effectiveUsersBalance.map(async (e) => {
        const effectiveBlocks =
          e.startBlock >= startBlock ? e.endBlock - e.startBlock + 1 : e.endBlock - startBlock + 1;

        const effectiveBalance = Math.floor(
          (Number(e.effectiveBlocks) / Number(totalEffectiveBlocks)) * Number(e.balance)
        );

        // const rate = this.getStakerRate(e.type);
        const reward = (e.effectiveEras / 90) * e.rate * e.balance;

        return {
          account: e.account,
          type: e.type,
          rate: e.rate,
          startBlock: e.startBlock,
          endBlock: e.endBlock,
          balance: e.balance,
          effectiveBlocks: effectiveBlocks,
          effectiveEras: e.effectiveEras,
          effectiveBalance: effectiveBalance.toString(),
          reward: reward > 0.000001 ? reward : 0,
        };
      })
    );

    console.log('effectiveBalanceWithReward', effectiveBalanceWithReward[0]);
    const totalReward = effectiveBalanceWithReward.reduce((acc, cur) => acc + cur.reward, 0);

    const effectiveBalanceWithPercentage = effectiveBalanceWithReward.map((e) => ({
      ...e,
      percentage: (Number(e.reward) / Number(totalReward)) * 100,
    }));

    this.logger.log('total reward', totalReward);

    await this.effectiveBalanceModel.deleteMany({
      startBlock: { $gte: startBlock },
      endBlock: { $lte: endBlock },
    });

    const ops = effectiveBalanceWithPercentage.map(
      (e) =>
        ({
          updateOne: {
            filter: {
              account: e.account,
              startBlock: e.startBlock,
              endBlock: e.endBlock,
              type: e.type,
              balance: e.balance,
              effectiveBalance: e.effectiveBalance,
              effectiveBlocks: e.effectiveBlocks,
              rate: e.rate,
              reward: e.reward,
              percentage: e.percentage,
            },
            update: e,
            upsert: true,
          },
        } as any)
    );
    const pageSize = 2000;
    const totalPage = Math.ceil(ops.length / pageSize);
    this.logger.log(
      `Ready to save ${ops.length} effective balances in total page ${totalPage} on page size ${pageSize}`
    );
    for (let i = 0; i < totalPage; i++) {
      const start = i * pageSize;
      const end = (i + 1) * pageSize;
      this.logger.debug(`start inserting page ${i} from ${start} to ${end}`);
      await this.effectiveBalanceModel.bulkWrite(ops.slice(start, end), { ordered: false });
    }
  }

  async checkValidatorChilled(account: any, startBlock: number, endBlock: number) {
    const result = await this.chillEventService.getChilledEventInBlockRange(
      account,
      startBlock,
      endBlock
    );

    this.logger.debug(`Checking if ${account} is chilled: in block: ${startBlock} and ${endBlock}`);

    return result;
  }

  sortByStartBlockAsc(data: any) {
    return data.sort((a: any, b: any) => a.startBlock - b.startBlock);
  }

  groupByAccount(data: any) {
    const result = {};
    for (const record of data) {
      if (!result[record.account]) {
        result[record.account] = [];
      }
      result[record.account].push(record);
    }
    return result;
  }

  getBondedQuery(startBlock: number, endBlock: number) {
    return gql`
    query {
      bondeds(
        limit: 3000,
        where: { blockNumber_gte: ${startBlock}, blockNumber_lt: ${endBlock} }) {
          blockNumber
          stash
          amount
        }
    }
  `;
  }

  getWithdrawnQuery(startBlock: number, endBlock: number) {
    return gql`
      query {
        withdrawns(
          limit: 3000,
          where: { blockNumber_gte: ${startBlock}, blockNumber_lt: ${endBlock} }) {
            blockNumber
            stash
            amount
          }
      }
    `;
  }

  getUnbondedQuery(startBlock: number, endBlock: number) {
    return gql`
      query {
        unbondeds(
          limit: 3000,
          where: { blockNumber_gte: ${startBlock}, blockNumber_lt: ${endBlock} }) {
            blockNumber
            stash
            amount
          }
      }
    `;
  }

  async getBondedData(startBlock: number, endBlock: number) {
    const bondedData = await requestWithRetry(
      request(this.indexerGraphQLUrl, this.getBondedQuery(startBlock, endBlock)),
      { retries: 10 }
    );
    return bondedData['bondeds'];
  }

  async getUnbondedData(startBlock: number, endBlock: number) {
    const unbondedData = await requestWithRetry(
      request(this.indexerGraphQLUrl, this.getUnbondedQuery(startBlock, endBlock)),
      { retries: 10 }
    );
    return unbondedData['unbondeds'];
  }

  async getWithdrawnData(startBlock: number, endBlock: number) {
    const withdrawnData = await requestWithRetry(
      request(this.indexerGraphQLUrl, this.getWithdrawnQuery(startBlock, endBlock)),
      { retries: 10 }
    );
    return withdrawnData['withdrawns'] || [];
  }

  async fetchBondedAndWithdrawn(startBlock, endBlock) {
    const bonded = await this.getBondedData(startBlock, endBlock);
    const unbonded = await this.getWithdrawnData(startBlock, endBlock);

    return { bonded, unbonded };
  }

  // async fetchBondedAndUnbonded(startBlock: number, endBlock: number) {
  //   const bonded = await this.getBondedData(startBlock, endBlock);
  //   const unbonded = await this.getUnbondedData(startBlock, endBlock);

  //   return { bonded, unbonded };
  // }

  mergeBondedAndUnbonded(bonded: any, unbonded: any) {
    const merged = bonded
      .map((r) => ({ ...r, type: 'bonded' }))
      .concat(unbonded.map((r) => ({ ...r, type: 'unbonded' })))
      .sort((a, b) => a.blockNumber - b.blockNumber);
    return merged;
  }

  async addGenesisValidatorToBonded(startBlock: number) {
    if (startBlock !== 0) return [];
    const genesisValidators = await this.genesisValidatorModel.find({});
    const bonded = genesisValidators.map((v) => ({
      blockNumber: 0,
      stash: v.stash,
      amount: v.lockedBalance,
      type: 'bonded',
    }));
    return bonded;
  }

  async generateAccountLedger(bonded: any, unbonded: any, startBlock: number, endBlock: number) {
    const accountLedger = {};
    // need to calculate at each end of era
    for (const user of bonded) {
      const { stash, amount } = user;
      const prev = await this.ledgerModel.find({
        account: stash,
        endBlock: startBlock - 1,
      });
      const prevBonded = prev?.length > 0 ? BigInt(prev[0].bonded) : 0n;
      const prevUnbonded = prev?.length > 0 ? BigInt(prev[0].unbonded) : 0n;
      const prevTotal = prev?.length > 0 ? BigInt(prev[0].total) : 0n;
      if (!accountLedger[stash]) {
        accountLedger[stash] = {
          account: stash,
          bonded: prevBonded + BigInt(amount),
          unbonded: prevUnbonded + BigInt(0),
          total: prevTotal + BigInt(amount),
          startBlock,
          endBlock,
        };
      } else {
        accountLedger[stash].bonded += BigInt(amount);
        accountLedger[stash].total += BigInt(amount);
      }
    }

    for (const user of unbonded) {
      const { stash, amount } = user;
      const prev = await this.ledgerModel.find({
        account: stash,
        endBlock: startBlock - 1,
      });
      const prevBonded = prev?.length > 0 ? BigInt(prev[0].bonded) : 0n;
      const prevUnbonded = prev?.length > 0 ? BigInt(prev[0].unbonded) : 0n;
      const prevTotal = prev?.length > 0 ? BigInt(prev[0].total) : 0n;
      if (!accountLedger[stash]) {
        accountLedger[stash] = {
          account: stash,
          bonded: prevBonded + BigInt(0),
          unbonded: prevUnbonded + BigInt(amount),
          total: prevTotal - BigInt(amount),
          startBlock,
          endBlock,
        };
      } else {
        accountLedger[stash].unbonded += BigInt(amount);
        accountLedger[stash].total -= BigInt(amount);
      }
    }
    return accountLedger;
  }

  async generateLedgeAndSave(bonded: any, unbonded: any, startBlock: number, endBlock: number) {
    const accountLedger = await this.generateAccountLedger(bonded, unbonded, startBlock, endBlock);

    const prevAccountLedger = await this.ledgerModel.find({
      endBlock: startBlock - 1,
    });

    for (const prev of prevAccountLedger) {
      const { account, bonded, unbonded, total } = prev;
      if (!accountLedger[account]) {
        accountLedger[account] = {
          account,
          bonded,
          unbonded,
          total,
          startBlock,
          endBlock,
        };
      }
    }

    const accounts = Object.keys(accountLedger);
    const poolSize = accounts.reduce((acc, account) => {
      return (acc += Number(accountLedger[account].total));
    }, 0);

    const ops = accounts.map((account) => {
      const { bonded, unbonded, total, startBlock, endBlock } = accountLedger[account];
      const percentage = (Number(total) * 100) / poolSize;
      return {
        updateOne: {
          filter: { account, startBlock, endBlock },
          update: { bonded, unbonded, total, startBlock, endBlock, percentage: percentage },
          upsert: true,
        },
      };
    });

    await this.ledgerModel.bulkWrite(ops);

    return accountLedger;
  }

  async generateOngoingReport(mergedRecord: any) {
    const ongoingReport = {};
    for (const record of mergedRecord) {
      const { blockNumber, stash, amount, type } = record;
      if (!ongoingReport[stash]) {
        //init account
        ongoingReport[stash] = {
          account: stash,
          transactions: [],
        };
      }
      if (type === 'bonded') {
        ongoingReport[stash].transactions.push({
          blockNumber,
          amount: BigInt(amount),
          type,
        });
      } else {
        ongoingReport[stash].transactions.push({
          blockNumber,
          amount: BigInt(-amount),
          type,
        });
      }
    }
    return ongoingReport;
  }

  async calculateUserBalance(transactions: any, latestBlockNumber: number) {
    const balances = [];

    let prevBalance = BigInt(0);
    for (let i = 0; i < transactions.length; i++) {
      const startTx = transactions[i];
      if (i === transactions.length - 1) {
        //last transaction
        prevBalance += BigInt(startTx.amount);
        balances.push({
          startBlock: startTx.blockNumber,
          endBlock: latestBlockNumber,
          blocks: latestBlockNumber - startTx.blockNumber,
          balance: prevBalance,
        });
        continue;
      }

      const endTx = transactions[i + 1];
      prevBalance += BigInt(startTx.amount);
      balances.push({
        startBlock: startTx.blockNumber,
        endBlock: endTx.blockNumber,
        blocks: endTx.blockNumber - startTx.blockNumber,
        balance: prevBalance,
      });
    }
    return balances;
  }

  async saveTransactions(report: any) {
    const accounts = Object.keys(report);

    for (const account of accounts) {
      const { transactions } = report[account];
      const ops = transactions.map((tx) => {
        const { blockNumber, amount, type } = tx;
        return {
          updateOne: {
            filter: { blockNumber, account },
            update: { account, blockNumber, amount, type },
            upsert: true,
          },
        };
      });
      await this.transactionModel.bulkWrite(ops);
    }
  }

  async saveBalances(report: any) {
    const accounts = Object.keys(report);

    for (const account of accounts) {
      const { balance } = report[account];
      const ops = balance.map((b) => {
        return {
          updateOne: {
            filter: {
              startBlock: b.startBlock,
              endBlock: b.endBlock,
              account,
              blocks: b.blocks,
            },
            update: { ...b, account },
            upsert: true,
          },
        } as any;
      });

      await this.balanceModel.bulkWrite(ops);
    }
  }

  async getTotalBalance(endBlock: number) {
    const ledgers = await this.ledgerModel.find({ endBlock: endBlock });
    let total = 0n;
    for (const ledger of ledgers) {
      total += BigInt(ledger.total);
    }
    return total;
  }
}
