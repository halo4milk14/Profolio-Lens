import React, { useState } from 'react';
import { Sprout, TrendingUp, Coins, DollarSign, Percent } from 'lucide-react';
import type { StakingSummary, StakingPosition } from '../utils/stakingEngine';

interface Props {
  summary: StakingSummary;
  currentPrices: Record<string, number>;
}

export default function StakingDashboard({ summary, currentPrices }: Props) {
  const [selectedTicker, setSelectedTicker] = useState<string | null>(null);
  const [projectionMonths, setProjectionMonths] = useState(12);
  const [customApy, setCustomApy] = useState<number | null>(null);

  if (summary.positions.length === 0) {
    return (
      <div className="glass-card p-8 text-center">
        <Sprout className="w-12 h-12 text-lens-muted mx-auto mb-4" />
        <p className="text-lens-muted">No staking data found. Import transactions with stake/unstake/staking_reward types.</p>
      </div>
    );
  }

  const selectedPosition = selectedTicker
    ? summary.positions.find(p => p.ticker === selectedTicker)
    : null;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-semibold text-white flex items-center gap-2">
          <Sprout className="w-6 h-6 text-lens-accent" />
          Staking & Yield Dashboard
        </h3>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard label="Total Staked Value" value={`$${summary.totalStakedValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}`} icon={Coins} />
        <MetricCard label="Total Rewards" value={`$${summary.totalRewardValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}`} icon={DollarSign} />
        <MetricCard label="Est. Annual Income" value={`$${summary.totalEstimatedAnnualIncome.toLocaleString('en-US', { minimumFractionDigits: 2 })}`} icon={TrendingUp} />
        <MetricCard label="Overall APY" value={`${summary.overallApy.toFixed(2)}%`} icon={Percent} />
      </div>

      {/* Positions Table */}
      <div className="glass-card overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-lens-border">
              <th className="table-header">Asset</th>
              <th className="table-header text-right">Staked</th>
              <th className="table-header text-right">Rewards</th>
              <th className="table-header text-right">APY</th>
              <th className="table-header text-right">Value</th>
              <th className="table-header text-right">PnL</th>
            </tr>
          </thead>
          <tbody>
            {summary.positions.map(pos => (
              <tr
                key={pos.ticker}
                className={`border-b border-lens-border/50 cursor-pointer transition-colors ${
                  selectedTicker === pos.ticker ? 'bg-lens-accent/10' : 'hover:bg-lens-bg/30'
                }`}
                onClick={() => setSelectedTicker(selectedTicker === pos.ticker ? null : pos.ticker)}
              >
                <td className="table-cell">
                  <p className="font-medium text-white">{pos.ticker}</p>
                  <p className="text-xs text-lens-muted">{pos.rewardCount} rewards</p>
                </td>
                <td className="table-cell text-right">
                  {pos.currentlyStaked.toLocaleString('en-US', { maximumFractionDigits: 4 })} {pos.ticker}
                </td>
                <td className="table-cell text-right">
                  {pos.totalRewards.toLocaleString('en-US', { maximumFractionDigits: 4 })}
                </td>
                <td className="table-cell text-right text-lens-accent">
                  {pos.avgApy.toFixed(2)}%
                </td>
                <td className="table-cell text-right text-white">
                  ${pos.currentValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </td>
                <td className={`table-cell text-right ${pos.unrealizedPnL >= 0 ? 'text-lens-success' : 'text-lens-danger'}`}>
                  {pos.unrealizedPnL >= 0 ? '+' : ''}${pos.unrealizedPnL.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Selected Position Detail */}
      {selectedPosition && (
        <div className="glass-card p-6 animate-slide-up">
          <h4 className="text-lg font-semibold text-white mb-4">
            {selectedPosition.ticker} Details & Projections
          </h4>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="text-center">
              <p className="text-xs text-lens-muted">First Staked</p>
              <p className="text-lg font-bold text-white">
                {selectedPosition.firstStakeDate ? selectedPosition.firstStakeDate.toLocaleDateString() : 'N/A'}
              </p>
            </div>
            <div className="text-center">
              <p className="text-xs text-lens-muted">Cost Basis</p>
              <p className="text-lg font-bold text-white">
                ${selectedPosition.totalValueAtStake.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="text-center">
              <p className="text-xs text-lens-muted">Est. Annual</p>
              <p className="text-lg font-bold text-lens-accent">
                ${selectedPosition.estimatedAnnualValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="text-center">
              <p className="text-xs text-lens-muted">Total Rewards</p>
              <p className="text-lg font-bold text-lens-success">
                {selectedPosition.totalRewards.toLocaleString('en-US', { maximumFractionDigits: 4 })} {selectedPosition.ticker}
              </p>
            </div>
          </div>

          {/* Staking vs Selling Simulator */}
          <div className="border-t border-lens-border pt-4">
            <h5 className="text-sm font-semibold text-white mb-3">Staking vs Selling Projection</h5>
            <div className="flex flex-wrap gap-4 mb-4">
              <div>
                <label className="text-xs text-lens-muted block mb-1">Projection Period (months)</label>
                <input
                  type="range"
                  min={1}
                  max={60}
                  value={projectionMonths}
                  onChange={(e) => setProjectionMonths(Number(e.target.value))}
                  className="w-48"
                />
                <span className="text-sm text-white ml-2">{projectionMonths} months</span>
              </div>
              <div>
                <label className="text-xs text-lens-muted block mb-1">Custom APY (%)</label>
                <input
                  type="number"
                  value={customApy ?? selectedPosition.currentApy}
                  onChange={(e) => setCustomApy(Number(e.target.value))}
                  className="input-field w-24 py-1 px-2 text-sm"
                  step={0.1}
                />
              </div>
            </div>

            <StakingProjectionChart position={selectedPosition} months={projectionMonths} apy={customApy ?? selectedPosition.currentApy} currentPrice={currentPrices[selectedPosition.ticker] || 0} />
          </div>

          {/* Reward History */}
          {selectedPosition.rewardHistory.length > 0 && (
            <div className="border-t border-lens-border pt-4 mt-4">
              <h5 className="text-sm font-semibold text-white mb-3">Reward History</h5>
              <div className="max-h-48 overflow-y-auto space-y-1">
                {selectedPosition.rewardHistory.slice().reverse().map((r, i) => (
                  <div key={i} className="flex items-center justify-between p-2 bg-lens-bg rounded text-sm">
                    <span className="text-lens-muted">{r.date.toLocaleDateString()}</span>
                    <span className="text-white">+{r.quantity.toLocaleString('en-US', { maximumFractionDigits: 6 })} {r.ticker}</span>
                    <span className="text-lens-success">${r.valueUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MetricCard({ label, value, icon: Icon }: { label: string; value: string; icon: React.ElementType }) {
  return (
    <div className="glass-card p-4 text-center">
      <Icon className="w-5 h-5 text-lens-accent mx-auto mb-2" />
      <p className="text-xs text-lens-muted uppercase tracking-wider">{label}</p>
      <p className="text-xl font-bold text-white mt-1">{value}</p>
    </div>
  );
}

function StakingProjectionChart({ position, months, apy, currentPrice }: {
  position: StakingPosition;
  months: number;
  apy: number;
  currentPrice: number;
}) {
  const currentValue = position.currentlyStaked * currentPrice;
  const monthlyRate = apy / 100 / 12;

  const data: { month: number; staking: number; selling: number }[] = [];
  for (let m = 0; m <= months; m++) {
    const compound = currentValue * Math.pow(1 + monthlyRate, m);
    data.push({ month: m, staking: compound, selling: currentValue });
  }

  const finalStaking = data[data.length - 1].staking;
  const difference = finalStaking - currentValue;

  return (
    <div>
      <div className="grid grid-cols-3 gap-4 mb-4">
        <div className="text-center p-3 bg-lens-bg rounded-lg">
          <p className="text-xs text-lens-muted">If You Keep Staking</p>
          <p className="text-lg font-bold text-lens-success">
            ${finalStaking.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
        </div>
        <div className="text-center p-3 bg-lens-bg rounded-lg">
          <p className="text-xs text-lens-muted">If You Sell Now</p>
          <p className="text-lg font-bold text-white">
            ${currentValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
        </div>
        <div className="text-center p-3 bg-lens-bg rounded-lg">
          <p className="text-xs text-lens-muted">Difference</p>
          <p className={`text-lg font-bold ${difference >= 0 ? 'text-lens-success' : 'text-lens-danger'}`}>
            {difference >= 0 ? '+' : ''}${difference.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      {/* Simple bar chart */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-xs text-lens-muted w-12">Now</span>
          <div className="flex-1 h-6 bg-lens-bg rounded overflow-hidden flex">
            <div className="h-full bg-lens-accent/60" style={{ width: '50%' }} />
          </div>
          <span className="text-xs text-white w-20 text-right">${currentValue.toLocaleString('en-US', { maximumFractionDigits: 0 })}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-lens-muted w-12">{months}m</span>
          <div className="flex-1 h-6 bg-lens-bg rounded overflow-hidden flex">
            <div className="h-full bg-lens-success/60" style={{ width: `${Math.min(100, 50 + (difference / currentValue) * 50)}%` }} />
          </div>
          <span className="text-xs text-white w-20 text-right">${finalStaking.toLocaleString('en-US', { maximumFractionDigits: 0 })}</span>
        </div>
      </div>
    </div>
  );
}
