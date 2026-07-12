// ─── Tax Lot (FIFO) ───

export interface TaxLot {
  id: string;             // tx id that created the lot
  date: Date;
  ticker: string;
  quantity: number;
  costBasis: number;      // total cost
  costPerUnit: number;
  remaining: number;
}

// ─── Tax Events ───

export type GainTerm = 'short' | 'long';

export interface TaxEvent {
  id: string;
  date: Date;
  ticker: string;
  type: 'sale' | 'swap_out' | 'transfer_out';
  quantity: number;
  proceeds: number;
  costBasis: number;
  gain: number;
  term: GainTerm;         // short (<1yr) or long (≥1yr)
  buyDate: Date;          // date of the lot being sold
  sellDate: Date;         // same as `date`
  notes: string;
}

export interface TaxSummary {
  year: number;
  shortTermGains: number;
  shortTermLosses: number;
  longTermGains: number;
  longTermLosses: number;
  netShortTerm: number;
  netLongTerm: number;
  totalNet: number;
  events: TaxEvent[];
  incomeEvents: IncomeEvent[];
}

export interface IncomeEvent {
  id: string;
  date: Date;
  ticker: string;
  type: 'staking_reward' | 'mining_reward' | 'airdrop';
  quantity: number;
  valueUsd: number;
  notes: string;
}

export interface TaxLossHarvestOpportunity {
  ticker: string;
  assetName: string;
  quantity: number;
  currentPrice: number;
  costBasis: number;
  unrealizedLoss: number;
  daysHeld: number;
  isLongTerm: boolean;
  suggestion: string;
}

// ─── Benchmarks ───

export interface BenchmarkResult {
  name: string;
  description: string;
  finalValue: number;
  totalReturn: number;
  totalReturnPercent: number;
  timeSeries: { date: Date; value: number }[];
  vsPortfolio: number;    // difference from actual portfolio
  vsPortfolioPercent: number;
}

// ─── Advanced Metrics ───

export interface AdvancedMetrics {
  sharpeRatio: number;
  volatility: number;         // annualized std dev of daily returns
  maxDrawdown: number;        // max peak-to-trough (negative)
  maxDrawdownPercent: number;
  calmarRatio: number;        // return / |max drawdown|
  betaVsBtc: number | null;
  alphaVsBtc: number | null;
  sortinoRatio: number;
  avgDailyReturn: number;
  avgDailyReturnPercent: number;
  worstDay: number;
  bestDay: number;
  var95: number;              // Value at Risk (95%)
  cvar95: number;             // Conditional VaR
}

// ─── Correlation ───

export interface CorrelationCell {
  tickerA: string;
  tickerB: string;
  correlation: number;        // -1 to 1
  sampleSize: number;
}

// ─── Trade Journal ───

export type TradeTag =
  | 'FOMO'
  | 'DCA'
  | 'Rebalance'
  | 'Panic Sell'
  | 'Take Profit'
  | 'Stop Loss'
  | 'Conviction Buy'
  | 'Research'
  | 'News-Driven'
  | 'Technical'
  | 'Fundamental'
  | 'Experimental'
  | 'Airdrop Farm'
  | 'Staking'
  | 'Arbitrage'
  | 'Other';

export interface JournalEntry {
  txId: string;
  date: Date;
  ticker: string;
  tags: TradeTag[];
  notes: string;
  mood?: 'confident' | 'neutral' | 'anxious' | 'excited' | 'regretful';
  lessonsLearned?: string;
}

// ─── Staking / Yield ───

export interface StakingPosition {
  ticker: string;
  assetName: string;
  totalStaked: number;
  totalRewards: number;
  rewardEvents: StakingReward[];
  avgApy: number;
  currentApy: number;         // last known / computed
  estimatedAnnualRewards: number;
  estimatedAnnualValue: number;
  firstStakeDate: Date | null;
  totalValueAtStake: number;  // cost basis of staked amount
}

export interface StakingReward {
  id: string;
  date: Date;
  ticker: string;
  quantity: number;
  priceAtReward: number;
  valueUsd: number;
  source: string;
  apyAtTime: number | null;   // if we can estimate
}

// ─── Export Formats ───

export type ExportFormat = 'csv' | 'json' | 'form8949';

export interface Form8949Row {
  description: string;        // e.g. "1.5 BTC"
  dateAcquired: string;       // MM/DD/YYYY
  dateSold: string;           // MM/DD/YYYY
  proceeds: number;
  costBasis: number;
  gainLoss: number;
  term: 'short' | 'long';
}

// ─── Historical Price Cache ───

export interface CachedPrice {
  ticker: string;
  date: string;               // YYYY-MM-DD
  price: number;
  source: 'coingecko' | 'manual' | 'fallback';
  fetchedAt: string;          // ISO timestamp
}
