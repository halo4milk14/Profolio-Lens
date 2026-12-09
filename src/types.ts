export type TransactionType = 
  | 'buy' 
  | 'sell' 
  | 'swap_out' 
  | 'swap_in' 
  | 'deposit' 
  | 'withdrawal' 
  | 'transfer_in' 
  | 'transfer_out' 
  | 'stake' 
  | 'unstake' 
  | 'staking_reward' 
  | 'mining_reward' 
  | 'airdrop' 
  | 'fee' 
  | 'ignore'
  | 'other';

export interface Transaction {
  id: string;
  date: Date;
  assetName: string;
  ticker: string;
  type: TransactionType;
  quantity: number;
  priceUsd: number | null;
  totalUsd: number | null;
  feeAmount: number;
  feeCurrency: string;
  source: string;
  txHash: string;
  notes: string;
  confidence: 'high' | 'medium' | 'low';
  warnings: string[];
  rawCsvRow: Record<string, string>;
}

export interface Holding {
  ticker: string;
  assetName: string;
  quantity: number;
  averageCost: number;
  costBasis: number;
  currentPrice: number;
  currentValue: number;
  realizedPnL: number;
  unrealizedPnL: number;
  totalPnL: number;
  allocationPercent: number;
  totalFees: number;
  firstBuyDate: Date | null;
  lastTransactionDate: Date | null;
  transactionCount: number;
}

export interface PortfolioStats {
  totalValue: number;
  totalInvested: number;
  totalRealizedPnL: number;
  totalUnrealizedPnL: number;
  totalPnL: number;
  totalFees: number;
  totalReturnPercent: number;
  assetCount: number;
  transactionCount: number;
  bestPerformer: Holding | null;
  worstPerformer: Holding | null;
  largestHolding: Holding | null;
  dataQuality: {
    negativeBalances: string[];
    missingPrices: string[];
    missingValues: string[];
  };
}

export interface ColumnMapping {
  date?: string;
  assetName?: string;
  ticker?: string;
  type?: string;
  quantity?: string;
  price?: string;
  total?: string;
  fee?: string;
  feeCurrency?: string;
  source?: string;
  txHash?: string;
  notes?: string;
}

export interface TimeSeriesPoint {
  date: Date;
  value: number;
  invested: number;
  realizedPnL: number;
  unrealizedPnL: number;
}

export interface LensData {
  name: string;
  description: string;
  insights: string[];
  metrics: Record<string, number | string>;
}

export type View = 
  | 'import' 
  | 'dashboard' 
  | 'profile'
  | 'holdings' 
  | 'transactions' 
  | 'charts' 
  | 'lenses' 
  | 'projections' 
  | 'insights'
  | 'metrics'
  | 'benchmarks'
  | 'correlation'
  | 'tax'
  | 'journal'
  | 'staking'
  | 'export'
  | 'settings';
