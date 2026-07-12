import type { Transaction } from '../types';

export interface StakingPosition {
  ticker: string;
  assetName: string;
  totalStaked: number;
  currentlyStaked: number; // after unstakes
  totalRewards: number;
  rewardCount: number;
  avgApy: number;
  currentApy: number;
  estimatedAnnualRewards: number;
  estimatedAnnualValue: number;
  firstStakeDate: Date | null;
  lastStakeDate: Date | null;
  totalValueAtStake: number;
  currentValue: number;
  unrealizedPnL: number;
  rewardHistory: StakingRewardEntry[];
}

export interface StakingRewardEntry {
  date: Date;
  ticker: string;
  quantity: number;
  priceAtReward: number;
  valueUsd: number;
  source: string;
}

export interface StakingSummary {
  totalStakedValue: number;
  totalRewardValue: number;
  totalEstimatedAnnualIncome: number;
  overallApy: number;
  positions: StakingPosition[];
}

export function calculateStaking(transactions: Transaction[], currentPrices: Record<string, number>): StakingSummary {
  const byTicker: Record<string, {
    stakes: Transaction[];
    unstakes: Transaction[];
    rewards: Transaction[];
  }> = {};

  for (const tx of transactions) {
    if (!byTicker[tx.ticker]) {
      byTicker[tx.ticker] = { stakes: [], unstakes: [], rewards: [] };
    }
    if (tx.type === 'stake') byTicker[tx.ticker].stakes.push(tx);
    else if (tx.type === 'unstake') byTicker[tx.ticker].unstakes.push(tx);
    else if (tx.type === 'staking_reward') byTicker[tx.ticker].rewards.push(tx);
  }

  const positions: StakingPosition[] = [];
  let totalStakedValue = 0;
  let totalRewardValue = 0;
  let totalAnnualIncome = 0;

  for (const [ticker, data] of Object.entries(byTicker)) {
    if (data.stakes.length === 0 && data.rewards.length === 0) continue;

    let currentlyStaked = 0;
    let totalStakedQty = 0;
    let totalCostBasis = 0;
    let firstStakeDate: Date | null = null;
    let lastStakeDate: Date | null = null;

    for (const s of data.stakes) {
      currentlyStaked += s.quantity;
      totalStakedQty += s.quantity;
      const cost = s.totalUsd || (s.priceUsd || 0) * s.quantity;
      totalCostBasis += cost;
      if (!firstStakeDate || s.date < firstStakeDate) firstStakeDate = s.date;
      if (!lastStakeDate || s.date > lastStakeDate) lastStakeDate = s.date;
    }

    for (const u of data.unstakes) {
      currentlyStaked -= u.quantity;
    }

    const rewardHistory: StakingRewardEntry[] = [];
    let totalRewards = 0;
    let rewardValue = 0;
    let firstRewardDate: Date | null = null;
    let lastRewardDate: Date | null = null;

    for (const r of data.rewards) {
      totalRewards += r.quantity;
      const price = r.priceUsd || currentPrices[ticker] || 0;
      const value = r.totalUsd || price * r.quantity;
      rewardValue += value;
      rewardHistory.push({
        date: r.date,
        ticker,
        quantity: r.quantity,
        priceAtReward: price,
        valueUsd: value,
        source: r.source || 'Unknown',
      });
      if (!firstRewardDate || r.date < firstRewardDate) firstRewardDate = r.date;
      if (!lastRewardDate || r.date > lastRewardDate) lastRewardDate = r.date;
    }

    const currentPrice = currentPrices[ticker] || 0;
    const currentValue = currentlyStaked * currentPrice;
    const unrealizedPnL = currentValue - totalCostBasis;

    // Estimate APY from reward history
    let apy = 0;
    if (totalStakedQty > 0 && firstRewardDate && lastRewardDate) {
      const daysStaking = Math.max(1, (lastRewardDate.getTime() - firstRewardDate.getTime()) / (1000 * 60 * 60 * 24));
      const annualizedRewards = (totalRewards / daysStaking) * 365;
      const avgStaked = totalStakedQty; // simplified
      apy = avgStaked > 0 ? (annualizedRewards / avgStaked) * 100 : 0;
    }

    const estimatedAnnualRewards = currentlyStaked > 0 ? (currentlyStaked * apy) / 100 : 0;
    const estimatedAnnualValue = estimatedAnnualRewards * currentPrice;

    positions.push({
      ticker,
      assetName: data.stakes[0]?.assetName || ticker,
      totalStaked: totalStakedQty,
      currentlyStaked: Math.max(0, currentlyStaked),
      totalRewards,
      rewardCount: data.rewards.length,
      avgApy: apy,
      currentApy: apy,
      estimatedAnnualRewards,
      estimatedAnnualValue,
      firstStakeDate,
      lastStakeDate,
      totalValueAtStake: totalCostBasis,
      currentValue,
      unrealizedPnL,
      rewardHistory,
    });

    totalStakedValue += currentValue;
    totalRewardValue += rewardValue;
    totalAnnualIncome += estimatedAnnualValue;
  }

  const overallApy = totalStakedValue > 0 ? (totalAnnualIncome / totalStakedValue) * 100 : 0;

  return {
    totalStakedValue,
    totalRewardValue,
    totalEstimatedAnnualIncome: totalAnnualIncome,
    overallApy,
    positions: positions.sort((a, b) => b.currentValue - a.currentValue),
  };
}

/**
 * Staking vs Selling comparison
 * Shows what you'd have if you sold staked assets vs keeping them staked
 */
export function stakingVsSelling(
  position: StakingPosition,
  currentPrice: number,
  projectedApy: number,
  timeMonths: number
): { keepStaking: number; sellNow: number; difference: number; breakEvenMonths: number } {
  const currentValue = position.currentlyStaked * currentPrice;
  const monthlyReward = currentValue * (projectedApy / 100) / 12;
  const keepStaking = currentValue + monthlyReward * timeMonths;
  const sellNow = currentValue;
  const difference = keepStaking - sellNow;

  // How many months to break even if there's a cost to selling (tax, etc)
  // Simplified: assume 0 cost to sell, so break even is immediate
  const breakEvenMonths = monthlyReward > 0 ? 0 : Infinity;

  return { keepStaking, sellNow, difference, breakEvenMonths };
}
