import type { Holding, PortfolioStats, Transaction } from '../types';

export interface Insight {
  category: 'performance' | 'allocation' | 'risk' | 'behavior' | 'fees' | 'tax' | 'general' | 'data';
  severity: 'info' | 'warning' | 'success' | 'danger';
  title: string;
  message: string;
  metric?: string;
  value?: number;
}

export function generateInsights(
  holdings: Holding[],
  stats: PortfolioStats,
  transactions: Transaction[]
): Insight[] {
  const insights: Insight[] = [];

  // ── Data Quality Warning ─────────────────────────────────────
  if (stats.dataQuality.negativeBalances.length > 0) {
    insights.push({
      category: 'data',
      severity: 'warning',
      title: 'Missing Transaction Data',
      message: `${stats.dataQuality.negativeBalances.length} assets show negative balances, meaning your CSV is missing deposits from external wallets or other exchanges. Use the Data Fix tool to add missing transactions.`,
      metric: 'negativeBalances',
      value: stats.dataQuality.negativeBalances.length,
    });
  }
  
  // Portfolio overview
  insights.push({
    category: 'general',
    severity: stats.totalPnL >= 0 ? 'success' : 'warning',
    title: 'Portfolio Overview',
    message: `Your portfolio of ${stats.assetCount} assets has a total value of $${stats.totalValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} with an all-time return of ${stats.totalReturnPercent.toFixed(2)}% ($${stats.totalPnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`,
    metric: 'totalReturn',
    value: stats.totalReturnPercent,
  });
  
  // Best performer
  if (stats.bestPerformer && stats.bestPerformer.totalPnL > 0) {
    insights.push({
      category: 'performance',
      severity: 'success',
      title: 'Best Performer',
      message: `${stats.bestPerformer.ticker} is your best-performing asset with a total profit of $${stats.bestPerformer.totalPnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${((stats.bestPerformer.totalPnL / stats.bestPerformer.costBasis) * 100).toFixed(1)}% return)`,
      metric: 'bestPerformer',
      value: stats.bestPerformer.totalPnL,
    });
  }
  
  // Worst performer
  if (stats.worstPerformer && stats.worstPerformer.totalPnL < 0) {
    insights.push({
      category: 'performance',
      severity: 'danger',
      title: 'Worst Performer',
      message: `${stats.worstPerformer.ticker} is your worst-performing asset with a total loss of $${Math.abs(stats.worstPerformer.totalPnL).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${((stats.worstPerformer.totalPnL / stats.worstPerformer.costBasis) * 100).toFixed(1)}% return)`,
      metric: 'worstPerformer',
      value: stats.worstPerformer.totalPnL,
    });
  }
  
  // Concentration risk
  if (stats.largestHolding && stats.largestHolding.allocationPercent > 50) {
    insights.push({
      category: 'risk',
      severity: 'warning',
      title: 'Concentration Risk',
      message: `${stats.largestHolding.ticker} makes up ${stats.largestHolding.allocationPercent.toFixed(1)}% of your portfolio. Consider diversifying to reduce single-asset risk.`,
      metric: 'concentration',
      value: stats.largestHolding.allocationPercent,
    });
  }
  
  // Fees analysis
  if (stats.totalFees > 0) {
    const feePercent = stats.totalInvested > 0 ? (stats.totalFees / stats.totalInvested) * 100 : 0;
    insights.push({
      category: 'fees',
      severity: feePercent > 5 ? 'warning' : 'info',
      title: 'Trading Fees',
      message: `You've paid $${stats.totalFees.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} in fees across ${stats.transactionCount} transactions (${feePercent.toFixed(2)}% of your total investment).`,
      metric: 'totalFees',
      value: stats.totalFees,
    });
  }
  
  // Realized vs unrealized
  if (Math.abs(stats.totalRealizedPnL) > Math.abs(stats.totalUnrealizedPnL)) {
    insights.push({
      category: 'performance',
      severity: stats.totalRealizedPnL >= 0 ? 'success' : 'danger',
      title: 'Realized P&L Dominant',
      message: `Your realized P&L ($${stats.totalRealizedPnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) is larger than your unrealized P&L ($${stats.totalUnrealizedPnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}). Most of your portfolio performance is already locked in.`,
    });
  } else {
    insights.push({
      category: 'performance',
      severity: 'info',
      title: 'Unrealized P&L Dominant',
      message: `Your unrealized P&L ($${stats.totalUnrealizedPnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) is larger than your realized P&L ($${stats.totalRealizedPnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}). Most of your gains/losses are still on paper.`,
    });
  }
  
  // Trading frequency
  const firstTx = transactions[0]?.date;
  const lastTx = transactions[transactions.length - 1]?.date;
  if (firstTx && lastTx) {
    const daysDiff = (lastTx.getTime() - firstTx.getTime()) / (1000 * 60 * 60 * 24);
    const txPerMonth = daysDiff > 0 ? (transactions.length / daysDiff) * 30 : 0;
    
    insights.push({
      category: 'behavior',
      severity: txPerMonth > 30 ? 'warning' : 'info',
      title: 'Trading Frequency',
      message: `You've made ${transactions.length} transactions over ${Math.round(daysDiff)} days, averaging ${txPerMonth.toFixed(1)} transactions per month.${txPerMonth > 30 ? ' Consider reducing frequency to minimize fees.' : ''}`,
      metric: 'txPerMonth',
      value: txPerMonth,
    });
  }
  
  // Assets in loss
  const losingAssets = holdings.filter(h => h.totalPnL < 0 && h.quantity > 0);
  if (losingAssets.length > 0) {
    const totalLoss = losingAssets.reduce((sum, h) => sum + Math.abs(h.totalPnL), 0);
    insights.push({
      category: 'performance',
      severity: 'warning',
      title: 'Underwater Positions',
      message: `${losingAssets.length} of your ${stats.assetCount} holdings are currently at a loss, with a combined unrealized loss of $${totalLoss.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`,
      metric: 'underwaterCount',
      value: losingAssets.length,
    });
  }
  
  // Tax insights
  if (stats.totalRealizedPnL > 0) {
    insights.push({
      category: 'tax',
      severity: 'info',
      title: 'Taxable Gains',
      message: `You have $${stats.totalRealizedPnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} in realized gains that may be subject to capital gains tax. Consider tax-loss harvesting if you have unrealized losses to offset.`,
      metric: 'taxableGains',
      value: stats.totalRealizedPnL,
    });
  }
  
  // DCA analysis
  const buyTxs = transactions.filter(t => t.type === 'buy');
  if (buyTxs.length > 5) {
    const buyAmounts = buyTxs.map(t => t.totalUsd || 0).filter(v => v > 0);
    if (buyAmounts.length > 0) {
      const avgBuy = buyAmounts.reduce((a, b) => a + b, 0) / buyAmounts.length;
      insights.push({
        category: 'behavior',
        severity: 'info',
        title: 'Buying Pattern',
        message: `Your average purchase size is $${avgBuy.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} across ${buyTxs.length} buy transactions.`,
      });
    }
  }
  
  // Portfolio efficiency
  if (stats.totalFees > 0 && stats.totalInvested > 0) {
    const feeEfficiency = (stats.totalPnL / stats.totalFees);
    insights.push({
      category: 'fees',
      severity: feeEfficiency < 1 ? 'warning' : 'success',
      title: 'Fee Efficiency',
      message: `For every $1 paid in fees, you've generated $${feeEfficiency.toFixed(2)} in profit. ${feeEfficiency < 1 ? 'Your fees are eating into your returns.' : 'Your returns are well covering your trading costs.'}`,
      metric: 'feeEfficiency',
      value: feeEfficiency,
    });
  }

  // Swap vs buy/sell ratio
  const swapTxs = transactions.filter(t => t.type === 'swap_out' || t.type === 'swap_in');
  const buySellTxs = transactions.filter(t => t.type === 'buy' || t.type === 'sell');
  if (swapTxs.length > 0 && buySellTxs.length > 0) {
    const swapRatio = (swapTxs.length / (swapTxs.length + buySellTxs.length)) * 100;
    insights.push({
      category: 'behavior',
      severity: swapRatio > 50 ? 'warning' : 'info',
      title: 'Swap Activity',
      message: `${swapRatio.toFixed(0)}% of your trade activity is swaps vs direct buys/sells. ${swapRatio > 50 ? 'High swap volume may indicate frequent rebalancing or trading pairs.' : 'Your trading style is primarily direct buy/sell.'}`,
      metric: 'swapRatio',
      value: swapRatio,
    });
  }

  // Average hold time for current positions
  const holdTimes = holdings
    .filter(h => h.quantity > 0 && h.firstBuyDate)
    .map(h => {
      const days = (Date.now() - (h.firstBuyDate?.getTime() || Date.now())) / (1000 * 60 * 60 * 24);
      return days;
    });
  if (holdTimes.length > 0) {
    const avgHoldDays = holdTimes.reduce((a, b) => a + b, 0) / holdTimes.length;
    const avgHoldMonths = avgHoldDays / 30;
    insights.push({
      category: 'behavior',
      severity: avgHoldMonths < 3 ? 'info' : avgHoldMonths < 12 ? 'success' : 'success',
      title: 'Average Hold Time',
      message: `Your current positions have been held an average of ${avgHoldMonths.toFixed(1)} months. ${avgHoldMonths < 3 ? 'Short-term trader — be mindful of tax implications.' : avgHoldMonths < 12 ? 'Medium-term holder — good for balancing short and long-term gains.' : 'Long-term holder — your positions may qualify for long-term capital gains treatment.'}`,
      metric: 'avgHoldMonths',
      value: avgHoldMonths,
    });
  }

  // Most active month
  const txsByMonth: Record<string, number> = {};
  for (const tx of transactions) {
    const key = `${tx.date.getFullYear()}-${String(tx.date.getMonth() + 1).padStart(2, '0')}`;
    txsByMonth[key] = (txsByMonth[key] || 0) + 1;
  }
  const sortedMonths = Object.entries(txsByMonth).sort((a, b) => b[1] - a[1]);
  if (sortedMonths.length > 0) {
    const [topMonth, topCount] = sortedMonths[0];
    const [year, month] = topMonth.split('-');
    const monthName = new Date(Number(year), Number(month) - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    insights.push({
      category: 'behavior',
      severity: 'info',
      title: 'Most Active Month',
      message: `Your most active trading month was ${monthName} with ${topCount} transactions.`,
      metric: 'mostActiveMonth',
      value: topCount,
    });
  }

  // Diversification check
  if (stats.assetCount > 0) {
    const top3Allocation = holdings.slice(0, 3).reduce((sum, h) => sum + h.allocationPercent, 0);
    insights.push({
      category: 'risk',
      severity: top3Allocation > 80 ? 'warning' : top3Allocation > 60 ? 'info' : 'success',
      title: 'Diversification',
      message: `Your top 3 holdings make up ${top3Allocation.toFixed(1)}% of your portfolio. ${top3Allocation > 80 ? 'Consider spreading risk across more assets.' : top3Allocation > 60 ? 'Reasonably diversified.' : 'Well diversified across assets.'}`,
      metric: 'top3Allocation',
      value: top3Allocation,
    });
  }
  
  return insights;
}
