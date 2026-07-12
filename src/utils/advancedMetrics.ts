import type { TimeSeriesPoint } from '../types';

/**
 * Calculate advanced portfolio metrics from a daily time series.
 */
export interface AdvancedMetrics {
  sharpeRatio: number;
  volatility: number;
  maxDrawdown: number;
  maxDrawdownPercent: number;
  calmarRatio: number;
  betaVsBtc: number | null;
  alphaVsBtc: number | null;
  sortinoRatio: number;
  avgDailyReturn: number;
  avgDailyReturnPercent: number;
  worstDay: number;
  bestDay: number;
  var95: number;
  cvar95: number;
}

function calculateDailyReturns(points: TimeSeriesPoint[]): number[] {
  if (points.length < 2) return [];
  const returns: number[] = [];
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1].value;
    const curr = points[i].value;
    if (prev > 0) {
      returns.push((curr - prev) / prev);
    }
  }
  return returns;
}

function mean(arr: number[]): number {
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function stdDev(arr: number[]): number {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  const variance = arr.reduce((sum, v) => sum + Math.pow(v - m, 2), 0) / (arr.length - 1);
  return Math.sqrt(variance);
}

export function calculateAdvancedMetrics(
  portfolioSeries: TimeSeriesPoint[],
  btcSeries?: TimeSeriesPoint[]
): AdvancedMetrics {
  const dailyReturns = calculateDailyReturns(portfolioSeries);

  if (dailyReturns.length === 0) {
    return {
      sharpeRatio: 0,
      volatility: 0,
      maxDrawdown: 0,
      maxDrawdownPercent: 0,
      calmarRatio: 0,
      betaVsBtc: null,
      alphaVsBtc: null,
      sortinoRatio: 0,
      avgDailyReturn: 0,
      avgDailyReturnPercent: 0,
      worstDay: 0,
      bestDay: 0,
      var95: 0,
      cvar95: 0,
    };
  }

  const avgDaily = mean(dailyReturns);
  const dailyVol = stdDev(dailyReturns);

  // Annualize (252 trading days)
  const annualizedReturn = avgDaily * 252;
  const annualizedVol = dailyVol * Math.sqrt(252);

  // Sharpe Ratio (assuming 0% risk-free for simplicity, or 5%)
  const riskFreeRate = 0.05;
  const sharpeRatio = annualizedVol > 0 ? (annualizedReturn - riskFreeRate) / annualizedVol : 0;

  // Sortino (downside deviation only)
  const downsideReturns = dailyReturns.filter(r => r < 0);
  const downsideDev = downsideReturns.length > 0 ? stdDev(downsideReturns) * Math.sqrt(252) : 0;
  const sortinoRatio = downsideDev > 0 ? (annualizedReturn - riskFreeRate) / downsideDev : 0;

  // Max Drawdown
  let peak = portfolioSeries[0]?.value || 0;
  let maxDD = 0;
  let maxDDPercent = 0;
  for (const p of portfolioSeries) {
    if (p.value > peak) peak = p.value;
    const dd = peak - p.value;
    const ddPct = peak > 0 ? (dd / peak) * 100 : 0;
    if (dd > maxDD) {
      maxDD = dd;
      maxDDPercent = ddPct;
    }
  }

  // Calmar = annual return / |max drawdown|
  const calmarRatio = maxDD > 0 ? annualizedReturn / (maxDDPercent / 100) : 0;

  // VaR / CVaR
  const sorted = [...dailyReturns].sort((a, b) => a - b);
  const varIndex = Math.floor(sorted.length * 0.05);
  const var95 = sorted[varIndex] || 0;
  const tail = sorted.slice(0, varIndex + 1);
  const cvar95 = tail.length > 0 ? mean(tail) : 0;

  // Beta vs BTC
  let betaVsBtc: number | null = null;
  let alphaVsBtc: number | null = null;

  if (btcSeries && btcSeries.length >= 2) {
    const btcReturns = calculateDailyReturns(btcSeries);
    // Align by date
    const paired: [number, number][] = [];
    for (let i = 0; i < Math.min(dailyReturns.length, btcReturns.length); i++) {
      paired.push([dailyReturns[i], btcReturns[i]]);
    }
    if (paired.length >= 10) {
      const portMean = mean(paired.map(p => p[0]));
      const btcMean = mean(paired.map(p => p[1]));
      const btcVar = paired.reduce((sum, p) => sum + Math.pow(p[1] - btcMean, 2), 0) / (paired.length - 1);
      const covariance = paired.reduce((sum, p) => sum + (p[0] - portMean) * (p[1] - btcMean), 0) / (paired.length - 1);
      betaVsBtc = btcVar > 0 ? covariance / btcVar : 0;
      alphaVsBtc = portMean - (betaVsBtc * btcMean);
    }
  }

  return {
    sharpeRatio,
    volatility: annualizedVol,
    maxDrawdown: -maxDD,
    maxDrawdownPercent: -maxDDPercent,
    calmarRatio,
    betaVsBtc,
    alphaVsBtc,
    sortinoRatio,
    avgDailyReturn: avgDaily,
    avgDailyReturnPercent: avgDaily * 100,
    worstDay: Math.min(...dailyReturns) * 100,
    bestDay: Math.max(...dailyReturns) * 100,
    var95: var95 * 100,
    cvar95: cvar95 * 100,
  };
}
