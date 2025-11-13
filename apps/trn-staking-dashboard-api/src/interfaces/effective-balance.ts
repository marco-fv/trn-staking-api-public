export interface IEffectiveBalance {
  account: string;
  rate: number;
  accountType: string;
  eraIndex: number;
  endBlock: number;
  percentage: number;
  reward: string;
  effectiveEras: number;
  effectiveBalance: string;
  effectiveBlocks: number;
}

export interface IReportEffectiveBalance {
  account: string;
  rate: number;
  type: string;
  startBlock: number;
  endBlock: number;
  effectiveEras: number;
  effectiveBalance: string;
  effectiveBlocks: number;
  reward: string;
}

export interface IReportBalance {
  account: string;
  blockNumber: number;
  startBlock: number;
  endBlock: number;
  balance: string;
}