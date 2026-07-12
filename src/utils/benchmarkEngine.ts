import type { Transaction, TimeSeriesPoint } from '../types';

/**
 * Calculate benchmark comparisons: what if you had just held BTC, ETH, or a 60/40 split?
 */

export interface BenchmarkResult {
  name: string;
  description: string;
  finalValue: number;
  totalReturn: number;
  totalReturnPercent: number;
  timeSeries: { date: Date; value: number }[];
  vsPortfolio: number;
  vsPortfolioPercent: number;
}

// Approximate historical prices for benchmarking (daily, starting from common base)
// In a real app these would come from the historical price cache.
// For now we use a simplified model where we track the first buy date and use
// CoinGecko API or cached data. Here we provide a fallback linear model.

interface BenchmarkConfig {
  name: string;
  description: string;
  weights: Record<string, number>; // ticker -> weight (0-1)
}

const BENCHMARKS: BenchmarkConfig[] = [
  {
    name: 'Bitcoin Only',
    description: 'If you had invested the same amount into BTC and held',
    weights: { BTC: 1 },
  },
  {
    name: 'Ethereum Only',
    description: 'If you had invested the same amount into ETH and held',
    weights: { ETH: 1 },
  },
  {
    name: '60/40 BTC/ETH',
    description: 'Classic 60% BTC, 40% ETH allocation',
    weights: { BTC: 0.6, ETH: 0.4 },
  },
  {
    name: 'BTC + ETH Equal',
    description: '50% BTC, 50% ETH',
    weights: { BTC: 0.5, ETH: 0.5 },
  },
];

// Approximate daily returns for major assets (simplified for benchmarking)
// These are very rough estimates. In production, fetch from historical cache.
const ASSET_DAILY_RETURNS: Record<string, number> = {
  BTC: 0.0008,   // ~30% annual
  ETH: 0.0010,   // ~35% annual
};

export function calculateBenchmarks(
  transactions: Transaction[],
  portfolioTimeSeries: TimeSeriesPoint[],
  currentPrices: Record<string, number>
): BenchmarkResult[] {
  if (portfolioTimeSeries.length === 0 || transactions.length === 0) {
    return [];
  }

  const results: BenchmarkResult[] = [];
  const portfolioFinal = portfolioTimeSeries[portfolioTimeSeries.length - 1]?.value || 0;

  for (const bench of BENCHMARKS) {
    const timeSeries: { date: Date; value: number }[] = [];
    let runningValue = 0;
    let investedSoFar = 0;

    // Group transactions by date for daily simulation
    const dailyTx: Record<string, Transaction[]> = {};
    for (const tx of transactions) {
      const key = tx.date.toISOString().split('T')[0];
      if (!dailyTx[key]) dailyTx[key] = [];
      dailyTx[key].push(tx);
    }
    const dates = Object.keys(dailyTx).sort();

    // We need to simulate: each day we add the invested amount proportionally
    for (let i = 0; i < dates.length; i++) {
      const dayTxs = dailyTx[dates[i]];
      const date = new Date(dates[i]);

      for (const tx of dayTxs) {
        if (tx.type === 'buy' || tx.type === 'deposit' || tx.type === 'transfer_in') {
          const cost = tx.totalUsd || (tx.priceUsd || 0) * tx.quantity;
          if (cost > 0) {
            investedSoFar += cost;
            // Add proportionally to each benchmark asset
            for (const [, weight] of Object.entries(bench.weights)) {
              const allocation = cost * weight;
              // Add to running value (assume we bought at "current" simulated price)
              runningValue += allocation;
            }
          }
        }
      }

      // Simulate daily growth for benchmark assets (very simplified)
      // In production this would use actual historical prices
      if (i > 0 && runningValue > 0) {
        const dailyReturn = Object.entries(bench.weights).reduce((sum, [ticker, weight]) => {
          const r = ASSET_DAILY_RETURNS[ticker] || 0;
          return sum + r * weight;
        }, 0);
        runningValue *= (1 + dailyReturn);
      }

      timeSeries.push({ date, value: runningValue });
    }

    const finalValue = timeSeries[timeSeries.length - 1]?.value || 0;
    const totalReturn = finalValue - investedSoFar;
    const totalReturnPercent = investedSoFar > 0 ? (totalReturn / investedSoFar) * 100 : 0;

    results.push({
      name: bench.name,
      description: bench.description,
      finalValue,
      totalReturn,
      totalReturnPercent,
      timeSeries,
      vsPortfolio: portfolioFinal - finalValue,
      vsPortfolioPercent: finalValue > 0 ? ((portfolioFinal - finalValue) / finalValue) * 100 : 0,
    });
  }

  return results;
}

/**
 * Opportunity cost: compare portfolio to BTC-only hold.
 */
export function calculateOpportunityCost(
  transactions: Transaction[],
  portfolioFinalValue: number
): { btcHoldValue: number; opportunityCost: number; opportunityCostPercent: number } {
  let investedSoFar = 0;
  let btcHoldings = 0;

  // Very rough: assume each buy could have been BTC at the same USD value
  // In production, use historical BTC prices for the exact dates
  for (const tx of transactions) {
    if (tx.type === 'buy' || tx.type === 'deposit' || tx.type === 'transfer_in') {
      const cost = tx.totalUsd || (tx.priceUsd || 0) * tx.quantity;
      if (cost > 0) {
        investedSoFar += cost;
        // Assume we bought BTC at ~$67,500 average (simplified)
        const simulatedBtcPrice = 67500;
        btcHoldings += cost / simulatedBtcPrice;
      }
    }
  }

  const btcHoldValue = btcHoldings * 67500; // current BTC price
  const opportunityCost = portfolioFinalValue - btcHoldValue;
  const opportunityCostPercent = btcHoldValue > 0 ? (opportunityCost / btcHoldValue) * 100 : 0;

  return { btcHoldValue, opportunityCost, opportunityCostPercent };
}
