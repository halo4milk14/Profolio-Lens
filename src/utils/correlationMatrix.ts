import type { Transaction } from '../types';
import type { CorrelationCell } from '../types/index';

/**
 * Calculate correlation matrix between all assets in the portfolio.
 * Uses daily return correlation based on transaction history.
 * In production, this would use actual historical price data.
 */

function calculateDailyReturns(prices: number[]): number[] {
  const returns: number[] = [];
  for (let i = 1; i < prices.length; i++) {
    if (prices[i - 1] > 0) {
      returns.push((prices[i] - prices[i - 1]) / prices[i - 1]);
    }
  }
  return returns;
}

function correlation(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 3) return 0;

  const meanA = a.slice(0, n).reduce((sum, v) => sum + v, 0) / n;
  const meanB = b.slice(0, n).reduce((sum, v) => sum + v, 0) / n;

  let num = 0;
  let denA = 0;
  let denB = 0;

  for (let i = 0; i < n; i++) {
    const da = a[i] - meanA;
    const db = b[i] - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }

  const denom = Math.sqrt(denA * denB);
  return denom > 0 ? num / denom : 0;
}

/**
 * Build a correlation matrix from transaction history.
 * Since we don't have daily price data for all assets, we estimate correlations
 * from the timing and direction of transactions as a fallback,
 * and supplement with known crypto market correlations.
 */
export function calculateCorrelationMatrix(
  transactions: Transaction[],
  currentPrices: Record<string, number>
): { tickers: string[]; matrix: CorrelationCell[][] } {
  // Get all tickers that appear in transactions
  const tickerSet = new Set<string>();
  for (const tx of transactions) {
    tickerSet.add(tx.ticker);
  }
  const tickers = Array.from(tickerSet).sort();

  if (tickers.length < 2) {
    return { tickers, matrix: [] };
  }

  // Known crypto correlations (approximate, from market data)
  // These serve as baselines when we don't have enough transaction data
  const knownCorrelations: Record<string, Record<string, number>> = {
    BTC: { ETH: 0.75, SOL: 0.65, ADA: 0.60, DOT: 0.55, AVAX: 0.58, NEAR: 0.52, LINK: 0.62, MATIC: 0.58, POL: 0.58 },
    ETH: { BTC: 0.75, SOL: 0.72, ADA: 0.68, DOT: 0.65, AVAX: 0.70, NEAR: 0.62, LINK: 0.75, MATIC: 0.78, POL: 0.78 },
    SOL: { BTC: 0.65, ETH: 0.72, ADA: 0.70, DOT: 0.55, AVAX: 0.65, NEAR: 0.60, LINK: 0.62, MATIC: 0.65, POL: 0.65 },
    ADA: { BTC: 0.60, ETH: 0.68, SOL: 0.70, DOT: 0.62, AVAX: 0.60, NEAR: 0.55, LINK: 0.58, MATIC: 0.62, POL: 0.62 },
    DOT: { BTC: 0.55, ETH: 0.65, SOL: 0.55, ADA: 0.62, AVAX: 0.58, NEAR: 0.65, LINK: 0.55, MATIC: 0.60, POL: 0.60 },
    AVAX: { BTC: 0.58, ETH: 0.70, SOL: 0.65, ADA: 0.60, DOT: 0.58, NEAR: 0.58, LINK: 0.62, MATIC: 0.68, POL: 0.68 },
    NEAR: { BTC: 0.52, ETH: 0.62, SOL: 0.60, ADA: 0.55, DOT: 0.65, AVAX: 0.58, LINK: 0.55, MATIC: 0.58, POL: 0.58 },
    LINK: { BTC: 0.62, ETH: 0.75, SOL: 0.62, ADA: 0.58, DOT: 0.55, AVAX: 0.62, NEAR: 0.55, MATIC: 0.65, POL: 0.65 },
    MATIC: { BTC: 0.58, ETH: 0.78, SOL: 0.65, ADA: 0.62, DOT: 0.60, AVAX: 0.68, NEAR: 0.58, LINK: 0.65, POL: 1.0 },
    POL: { BTC: 0.58, ETH: 0.78, SOL: 0.65, ADA: 0.62, DOT: 0.60, AVAX: 0.68, NEAR: 0.58, LINK: 0.65, MATIC: 1.0 },
  };

  // Also estimate from transaction timing
  const tickerReturns: Record<string, number[]> = {};
  const dailyPrices: Record<string, Record<string, number>> = {};

  // Build approximate daily price series from transactions
  for (const tx of transactions) {
    const dateKey = tx.date.toISOString().split('T')[0];
    if (!dailyPrices[tx.ticker]) dailyPrices[tx.ticker] = {};
    const price = tx.priceUsd || (tx.totalUsd && tx.quantity > 0 ? tx.totalUsd / tx.quantity : 0);
    if (price > 0) {
      dailyPrices[tx.ticker][dateKey] = price;
    }
  }

  // Build return series for each ticker
  for (const ticker of tickers) {
    const dates = Object.keys(dailyPrices[ticker] || {}).sort();
    const prices = dates.map(d => dailyPrices[ticker][d]);
    if (prices.length >= 5) {
      tickerReturns[ticker] = calculateDailyReturns(prices);
    }
  }

  // Build correlation matrix
  const matrix: CorrelationCell[][] = [];

  for (const tickerA of tickers) {
    const row: CorrelationCell[] = [];
    for (const tickerB of tickers) {
      let corr: number;
      let sampleSize = 0;

      if (tickerA === tickerB) {
        corr = 1;
        sampleSize = 999;
      } else {
        // Try transaction-based correlation first
        const retA = tickerReturns[tickerA];
        const retB = tickerReturns[tickerB];
        if (retA && retB && retA.length >= 3 && retB.length >= 3) {
          corr = correlation(retA, retB);
          sampleSize = Math.min(retA.length, retB.length);
        } else {
          // Fall back to known correlations
          corr = knownCorrelations[tickerA]?.[tickerB] ?? 0;
          sampleSize = 0; // indicates estimated
        }
      }

      row.push({ tickerA, tickerB, correlation: corr, sampleSize });
    }
    matrix.push(row);
  }

  return { tickers, matrix };
}

/**
 * Find hidden concentration risk: assets that move together > threshold.
 */
export function findConcentrationRisk(
  matrix: CorrelationCell[][],
  threshold = 0.75
): { tickerA: string; tickerB: string; correlation: number }[] {
  const risks: { tickerA: string; tickerB: string; correlation: number }[] = [];

  for (let i = 0; i < matrix.length; i++) {
    for (let j = i + 1; j < matrix[i].length; j++) {
      const cell = matrix[i][j];
      if (Math.abs(cell.correlation) >= threshold) {
        risks.push({ tickerA: cell.tickerA, tickerB: cell.tickerB, correlation: cell.correlation });
      }
    }
  }

  return risks.sort((a, b) => Math.abs(b.correlation) - Math.abs(a.correlation));
}
