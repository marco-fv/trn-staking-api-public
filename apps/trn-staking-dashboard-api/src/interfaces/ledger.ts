export interface ILedger {
  account: string;
  total: string;
  percentage: number;
  startBlock?: number;
  endBlock?: number;
}