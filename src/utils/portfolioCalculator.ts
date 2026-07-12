import type { Transaction, Holding, PortfolioStats, TimeSeriesPoint } from '../types';

interface TaxLot {
  date: Date;
  quantity: number;
  costBasis: number;  // Total cost
  costPerUnit: number;
  remaining: number;
}

export function calculatePortfolio(transactions: Transaction[], currentPrices: Record<string, number> = {}): { holdings: Holding[]; stats: PortfolioStats; timeSeries: TimeSeriesPoint[] } {
  // Group transactions by ticker
  const byTicker: Record<string, Transaction[]> = {};
  for (const tx of transactions) {
    if (!byTicker[tx.ticker]) byTicker[tx.ticker] = [];
    byTicker[tx.ticker].push(tx);
  }
  
  const holdings: Holding[] = [];
  let totalRealizedPnL = 0;
  let totalUnrealizedPnL = 0;
  let totalFees = 0;
  
  // Calculate time series
  const timeSeries = calculateTimeSeries(transactions, currentPrices);
  
  for (const [ticker, txs] of Object.entries(byTicker)) {
    const lots: TaxLot[] = [];
    let quantity = 0;
    let realizedPnL = 0;
    let totalCostBasis = 0;
    let totalFeesForAsset = 0;
    let firstBuyDate: Date | null = null;
    let lastTxDate: Date | null = null;
    
    for (const tx of txs) {
      // Track dates
      if (!firstBuyDate && (tx.type === 'buy' || tx.type === 'deposit')) {
        firstBuyDate = tx.date;
      }
      if (!lastTxDate || tx.date > lastTxDate) {
        lastTxDate = tx.date;
      }
      
      // Track fees
      totalFeesForAsset += tx.feeAmount;
      totalFees += tx.feeAmount;
      
      const price = tx.priceUsd || (tx.totalUsd !== null && tx.totalUsd !== undefined && tx.quantity > 0 ? tx.totalUsd / tx.quantity : 0);
      
      switch (tx.type) {
        case 'buy':
        case 'swap_in':
        case 'deposit':
        case 'transfer_in':
        case 'airdrop':
        case 'mining_reward':
        case 'staking_reward': {
          const cost = tx.totalUsd || price * tx.quantity;
          if (cost > 0) {
            lots.push({
              date: tx.date,
              quantity: tx.quantity,
              costBasis: cost,
              costPerUnit: cost / tx.quantity,
              remaining: tx.quantity,
            });
          }
          quantity += tx.quantity;
          totalCostBasis += cost;
          break;
        }
        
        case 'sell':
        case 'withdrawal':
        case 'transfer_out':
        case 'swap_out': {
          let remainingToSell = tx.quantity;
          let proceeds = tx.totalUsd || price * tx.quantity;
          
          // FIFO: Sell oldest lots first
          while (remainingToSell > 0.00000001 && lots.length > 0) {
            const lot = lots[0];
            const sellFromLot = Math.min(remainingToSell, lot.remaining);
            const costOfSold = sellFromLot * lot.costPerUnit;
            const proceedsOfSold = (sellFromLot / tx.quantity) * proceeds;
            
            realizedPnL += proceedsOfSold - costOfSold;
            totalRealizedPnL += proceedsOfSold - costOfSold;
            
            lot.remaining -= sellFromLot;
            remainingToSell -= sellFromLot;
            totalCostBasis -= costOfSold;
            
            if (lot.remaining <= 0.00000001) {
              lots.shift();
            }
          }
          
          quantity -= tx.quantity;
          break;
        }
        
        case 'fee': {
          // Fees reduce the quantity but we've already tracked the fee amount
          break;
        }
      }
    }
    
    // ── Zero out ghost holdings ───────────────────────────
    // If we've sold out completely, cost basis should be 0.
    // Otherwise leftover costBasis creates phantom unrealized P&L.
    if (quantity <= 0.00000001) {
      totalCostBasis = 0;
    }

    // Calculate current stats
    const currentPrice = currentPrices[ticker] || 0;
    const currentValue = Math.max(0, quantity) * currentPrice;
    const avgCost = quantity > 0 ? totalCostBasis / quantity : 0;
    const unrealized = currentValue - totalCostBasis;
    
    totalUnrealizedPnL += unrealized;
    
    holdings.push({
      ticker,
      assetName: txs[0]?.assetName || ticker,
      quantity: Math.max(0, quantity),
      averageCost: avgCost,
      costBasis: Math.max(0, totalCostBasis),
      currentPrice,
      currentValue: Math.max(0, currentValue),
      realizedPnL,
      unrealizedPnL: unrealized,
      totalPnL: realizedPnL + unrealized,
      allocationPercent: 0, // Calculated later
      totalFees: totalFeesForAsset,
      firstBuyDate,
      lastTransactionDate: lastTxDate,
      transactionCount: txs.length,
    });
  }
  
  // Sort by current value descending
  holdings.sort((a, b) => b.currentValue - a.currentValue);
  
  // Calculate allocation percentages
  const totalValue = holdings.reduce((sum, h) => sum + h.currentValue, 0);
  for (const h of holdings) {
    h.allocationPercent = totalValue > 0 ? (h.currentValue / totalValue) * 100 : 0;
  }
  
  // Find best/worst performers and largest holding
  const nonZeroHoldings = holdings.filter(h => h.quantity > 0);
  const bestPerformer = nonZeroHoldings.length > 0 
    ? nonZeroHoldings.reduce((best, h) => h.totalPnL > best.totalPnL ? h : best)
    : null;
  const worstPerformer = nonZeroHoldings.length > 0
    ? nonZeroHoldings.reduce((worst, h) => h.totalPnL < worst.totalPnL ? h : worst)
    : null;
  const largestHolding = nonZeroHoldings.length > 0
    ? nonZeroHoldings.reduce((largest, h) => h.currentValue > largest.currentValue ? h : largest)
    : null;
  
  const totalInvested = holdings.reduce((sum, h) => sum + h.costBasis, 0);
  const totalPnL = totalRealizedPnL + totalUnrealizedPnL;
  const totalReturnPercent = totalInvested > 0 ? (totalPnL / totalInvested) * 100 : 0;
  
  // Data quality checks
  const negativeBalances: string[] = [];
  const missingPrices: string[] = [];
  const missingValues: string[] = [];
  
  // Calculate raw balances for data quality check
  const rawBalances: Record<string, number> = {};
  for (const tx of transactions) {
    if (!rawBalances[tx.ticker]) rawBalances[tx.ticker] = 0;
    const isInbound = ['buy', 'deposit', 'transfer_in', 'airdrop', 'mining_reward', 'staking_reward', 'swap_in'].includes(tx.type);
    const isOutbound = ['sell', 'withdrawal', 'transfer_out', 'swap_out'].includes(tx.type);
    if (isInbound) rawBalances[tx.ticker] += tx.quantity;
    if (isOutbound) rawBalances[tx.ticker] -= tx.quantity;
  }
  
  for (const [ticker, qty] of Object.entries(rawBalances)) {
    if (Math.abs(qty) > 0.0001 && qty < -0.0001) {
      negativeBalances.push(ticker);
    }
  }
  
  for (const h of holdings) {
    if (h.quantity > 0 && h.currentPrice <= 0) {
      missingPrices.push(h.ticker);
    }
    if (h.quantity > 0 && h.costBasis <= 0 && h.totalFees <= 0) {
      missingValues.push(h.ticker);
    }
  }
  
  const stats: PortfolioStats = {
    totalValue,
    totalInvested,
    totalRealizedPnL,
    totalUnrealizedPnL,
    totalPnL,
    totalFees,
    totalReturnPercent,
    assetCount: nonZeroHoldings.length,
    transactionCount: transactions.length,
    bestPerformer,
    worstPerformer,
    largestHolding,
    dataQuality: {
      negativeBalances,
      missingPrices,
      missingValues,
    },
  };
  
  return { holdings, stats, timeSeries };
}

function calculateTimeSeries(transactions: Transaction[], currentPrices: Record<string, number>): TimeSeriesPoint[] {
  // Group transactions by date (daily granularity)
  const dailyMap: Record<string, Transaction[]> = {};
  
  for (const tx of transactions) {
    const dateKey = tx.date.toISOString().split('T')[0];
    if (!dailyMap[dateKey]) dailyMap[dateKey] = [];
    dailyMap[dateKey].push(tx);
  }
  
  const dates = Object.keys(dailyMap).sort();
  const points: TimeSeriesPoint[] = [];
  
  // Running state
  const balances: Record<string, { quantity: number; costBasis: number }> = {};
  const lastKnownPrice: Record<string, number> = {};
  let cumulativeInvested = 0;
  let cumulativeRealized = 0;
  
  for (const dateKey of dates) {
    const dayTxs = dailyMap[dateKey];
    const date = new Date(dateKey);
    
    for (const tx of dayTxs) {
      const price = tx.priceUsd || (tx.totalUsd && tx.quantity > 0 ? tx.totalUsd / tx.quantity : 0);
      
      // Update last known price for this ticker from transaction data
      if (price && price > 0) {
        lastKnownPrice[tx.ticker] = price;
      }
      
      if (!balances[tx.ticker]) {
        balances[tx.ticker] = { quantity: 0, costBasis: 0 };
      }
      
      const isInbound = ['buy', 'deposit', 'transfer_in', 'airdrop', 'mining_reward', 'staking_reward', 'swap_in'].includes(tx.type);
      const isOutbound = ['sell', 'withdrawal', 'transfer_out', 'swap_out'].includes(tx.type);
      
      if (isInbound) {
        const cost = tx.totalUsd || price * tx.quantity;
        balances[tx.ticker].quantity += tx.quantity;
        balances[tx.ticker].costBasis += cost;
        cumulativeInvested += cost;
      } else if (isOutbound) {
        const proceeds = tx.totalUsd || price * tx.quantity;
        const bal = balances[tx.ticker];
        const avgCost = bal.quantity > 0 ? bal.costBasis / bal.quantity : 0;
        const costOfSold = tx.quantity * avgCost;
        
        bal.quantity -= tx.quantity;
        bal.costBasis -= costOfSold;
        cumulativeRealized += proceeds - costOfSold;
      }
    }
    
    // Calculate portfolio value at end of day using HISTORICAL prices
    // (the last known price from transactions up to this date)
    let dayValue = 0;
    for (const [ticker, bal] of Object.entries(balances)) {
      const historicalPrice = lastKnownPrice[ticker] || 0;
      dayValue += bal.quantity * historicalPrice;
    }
    
    points.push({
      date,
      value: dayValue,
      invested: cumulativeInvested,
      realizedPnL: cumulativeRealized,
      unrealizedPnL: dayValue - cumulativeInvested + cumulativeRealized,
    });
  }
  
  // Add today's value if after last transaction date
  const lastTxDate = dates.length > 0 ? new Date(dates[dates.length - 1]) : null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  if (lastTxDate && today > lastTxDate) {
    let currentValue = 0;
    for (const [ticker, bal] of Object.entries(balances)) {
      const price = currentPrices[ticker] || lastKnownPrice[ticker] || 0;
      currentValue += bal.quantity * price;
    }
    
    points.push({
      date: today,
      value: currentValue,
      invested: cumulativeInvested,
      realizedPnL: cumulativeRealized,
      unrealizedPnL: currentValue - cumulativeInvested + cumulativeRealized,
    });
  }
  
  return points;
}
