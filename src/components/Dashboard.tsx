import React, { useState } from 'react';
import { TrendingUp, TrendingDown, DollarSign, PieChart, Activity, Award, AlertTriangle, ShieldAlert, Plus } from 'lucide-react';
import type { PortfolioStats, Holding, Transaction } from '../types';
import { format } from 'date-fns';
import DataFixModal from './DataFixModal';

interface Props {
  stats: PortfolioStats;
  holdings: Holding[];
  transactions: Transaction[];
  onAddTransaction: (tx: Transaction) => void;
}

export default function Dashboard({ stats, holdings, transactions, onAddTransaction }: Props) {
  const [showFixModal, setShowFixModal] = useState(false);
  const topHoldings = holdings.slice(0, 5);
  const recentTransactions = [...transactions].reverse().slice(0, 10);
  
  return (
    <div className="space-y-6 animate-fade-in">
      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard
          label="Total Value"
          value={`$${stats.totalValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={DollarSign}
          color="cyan"
        />
        <MetricCard
          label="Total Invested"
          value={`$${stats.totalInvested.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={PieChart}
          color="purple"
        />
        <MetricCard
          label="All-Time Return"
          value={`${stats.totalReturnPercent >= 0 ? '+' : ''}${stats.totalReturnPercent.toFixed(2)}%`}
          icon={stats.totalReturnPercent >= 0 ? TrendingUp : TrendingDown}
          color={stats.totalReturnPercent >= 0 ? 'green' : 'red'}
          subValue={`$${stats.totalPnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
        />
        <MetricCard
          label="Total Fees"
          value={`$${stats.totalFees.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={Activity}
          color="orange"
        />
      </div>

      {/* P&L Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="metric-card">
          <p className="metric-label">Realized P&L</p>
          <p className={`metric-value ${stats.totalRealizedPnL >= 0 ? 'text-lens-success' : 'text-lens-danger'}`}>
            {stats.totalRealizedPnL >= 0 ? '+' : ''}
            ${stats.totalRealizedPnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="text-xs text-lens-muted mt-1">Gains/losses from closed positions</p>
        </div>
        <div className="metric-card">
          <p className="metric-label">Unrealized P&L</p>
          <p className={`metric-value ${stats.totalUnrealizedPnL >= 0 ? 'text-lens-success' : 'text-lens-danger'}`}>
            {stats.totalUnrealizedPnL >= 0 ? '+' : ''}
            ${stats.totalUnrealizedPnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="text-xs text-lens-muted mt-1">Paper gains/losses on open positions</p>
        </div>
        <div className="metric-card">
          <p className="metric-label">Assets Tracked</p>
          <p className="metric-value">{stats.assetCount}</p>
          <p className="text-xs text-lens-muted mt-1">{stats.transactionCount} total transactions</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Holdings */}
        <div className="glass-card p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <PieChart className="w-5 h-5 text-lens-accent" />
            Top Holdings
          </h3>
          <div className="space-y-3">
            {topHoldings.map(h => (
              <div key={h.ticker} className="flex items-center gap-4 p-3 bg-lens-bg rounded-lg">
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-cyan-500/20 to-purple-500/20 
                  flex items-center justify-center text-sm font-bold text-lens-accent">
                  {h.ticker.slice(0, 3)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-white">{h.assetName}</p>
                  <p className="text-xs text-lens-muted">
                    {h.quantity.toLocaleString('en-US', { maximumFractionDigits: 4 })} {h.ticker}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-medium text-white">
                    ${h.currentValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                  <p className={`text-xs ${h.totalPnL >= 0 ? 'text-lens-success' : 'text-lens-danger'}`}>
                    {h.allocationPercent.toFixed(1)}% · {h.totalPnL >= 0 ? '+' : ''}
                    ${h.totalPnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Performance */}
        <div className="glass-card p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Award className="w-5 h-5 text-lens-accent" />
            Performance Leaders
          </h3>
          
          {stats.bestPerformer && (
            <div className="p-4 bg-lens-success/10 border border-lens-success/30 rounded-lg mb-3">
              <p className="text-xs text-lens-success uppercase tracking-wider font-medium">Best Performer</p>
              <div className="flex items-center justify-between mt-1">
                <p className="text-lg font-bold text-white">{stats.bestPerformer.ticker}</p>
                <p className="text-lg font-bold text-lens-success">
                  +${stats.bestPerformer.totalPnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
            </div>
          )}
          
          {stats.worstPerformer && (
            <div className="p-4 bg-lens-danger/10 border border-lens-danger/30 rounded-lg mb-3">
              <p className="text-xs text-lens-danger uppercase tracking-wider font-medium">Worst Performer</p>
              <div className="flex items-center justify-between mt-1">
                <p className="text-lg font-bold text-white">{stats.worstPerformer.ticker}</p>
                <p className="text-lg font-bold text-lens-danger">
                  ${stats.worstPerformer.totalPnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
            </div>
          )}

          {stats.largestHolding && (
            <div className="p-4 bg-lens-accent/10 border border-lens-accent/30 rounded-lg">
              <p className="text-xs text-lens-accent uppercase tracking-wider font-medium">Largest Holding</p>
              <div className="flex items-center justify-between mt-1">
                <p className="text-lg font-bold text-white">{stats.largestHolding.ticker}</p>
                <p className="text-lg font-bold text-white">
                  {stats.largestHolding.allocationPercent.toFixed(1)}%
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Data Quality Warnings */}
      {(stats.dataQuality.negativeBalances.length > 0 || stats.dataQuality.missingPrices.length > 0) && (
        <div className="glass-card p-6 border-l-4 border-l-lens-warning">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-lens-warning" />
            Data Quality Issues
          </h3>
          <p className="text-sm text-lens-muted mb-4">
            These issues were detected in your data. Missing transactions may have occurred on other platforms or wallets that aren't included in this CSV export.
          </p>
          
          {stats.dataQuality.negativeBalances.length > 0 && (
            <div className="mb-4">
              <p className="text-sm font-medium text-lens-warning mb-2">
                <AlertTriangle className="w-4 h-4 inline mr-1" />
                {stats.dataQuality.negativeBalances.length} assets have negative balances
              </p>
              <p className="text-xs text-lens-muted mb-2">
                These assets show more sold than bought in your CSV. This usually means deposits from external wallets or exchanges are missing.
              </p>
              <div className="flex flex-wrap gap-2">
                {stats.dataQuality.negativeBalances.map(ticker => (
                  <span key={ticker} className="px-2 py-1 bg-lens-warning/10 text-lens-warning text-xs rounded-full border border-lens-warning/30">
                    {ticker}
                  </span>
                ))}
              </div>
              <button
                onClick={() => setShowFixModal(true)}
                className="mt-3 px-3 py-1.5 text-xs bg-lens-accent/20 text-lens-accent rounded-lg border border-lens-accent/30 hover:bg-lens-accent/30 transition-colors flex items-center gap-1"
              >
                <Plus className="w-3 h-3" />
                Add missing deposits to fix
              </button>
            </div>
          )}
          
          {stats.dataQuality.missingPrices.length > 0 && (
            <div className="mb-4">
              <p className="text-sm font-medium text-lens-warning mb-2">
                <AlertTriangle className="w-4 h-4 inline mr-1" />
                {stats.dataQuality.missingPrices.length} assets have no current price
              </p>
              <p className="text-xs text-lens-muted mb-2">
                These assets aren't mapped to a CoinGecko ID. Prices may be outdated or the ticker isn't recognized.
              </p>
              <div className="flex flex-wrap gap-2">
                {stats.dataQuality.missingPrices.map(ticker => (
                  <span key={ticker} className="px-2 py-1 bg-lens-warning/10 text-lens-warning text-xs rounded-full border border-lens-warning/30">
                    {ticker}
                  </span>
                ))}
              </div>
            </div>
          )}

          <DataFixModal
            isOpen={showFixModal}
            onClose={() => setShowFixModal(false)}
            onAdd={onAddTransaction}
            negativeBalanceAssets={stats.dataQuality.negativeBalances}
            currentHoldings={holdings.map(h => ({ ticker: h.ticker, quantity: h.quantity, currentPrice: h.currentPrice }))}
          />
        </div>
      )}

      {/* Recent Transactions */}
      <div className="glass-card p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Recent Transactions</h3>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-lens-border">
                <th className="table-header">Date</th>
                <th className="table-header">Asset</th>
                <th className="table-header">Type</th>
                <th className="table-header">Quantity</th>
                <th className="table-header">Price</th>
                <th className="table-header">Total</th>
              </tr>
            </thead>
            <tbody>
              {recentTransactions.map(tx => (
                <tr key={tx.id} className="border-b border-lens-border/50 hover:bg-lens-bg/50">
                  <td className="table-cell text-lens-text-secondary">
                    {format(tx.date, 'MMM d, yyyy')}
                  </td>
                  <td className="table-cell font-medium">{tx.ticker}</td>
                  <td className="table-cell">
                    <TypeBadge type={tx.type} />
                  </td>
                  <td className="table-cell">{tx.quantity.toLocaleString('en-US', { maximumFractionDigits: 6 })}</td>
                  <td className="table-cell text-lens-text-secondary">
                    {tx.priceUsd ? `$${tx.priceUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })}` : '--'}
                  </td>
                  <td className="table-cell">
                    {tx.totalUsd ? `$${tx.totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '--'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function MetricCard({ label, value, icon: Icon, color, subValue }: {
  label: string;
  value: string;
  icon: React.ElementType;
  color: string;
  subValue?: string;
}) {
  const colorClasses: Record<string, string> = {
    cyan: 'from-cyan-500/20 to-cyan-600/10 text-cyan-400',
    purple: 'from-purple-500/20 to-purple-600/10 text-purple-400',
    green: 'from-emerald-500/20 to-emerald-600/10 text-emerald-400',
    red: 'from-red-500/20 to-red-600/10 text-red-400',
    orange: 'from-orange-500/20 to-orange-600/10 text-orange-400',
  };

  return (
    <div className="metric-card">
      <div className="flex items-center justify-between mb-2">
        <p className="metric-label">{label}</p>
        <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${colorClasses[color]} flex items-center justify-center`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <p className="metric-value">{value}</p>
      {subValue && (
        <p className="text-sm text-lens-muted mt-1">{subValue}</p>
      )}
    </div>
  );
}

function TypeBadge({ type }: { type: string }) {
  const colors: Record<string, string> = {
    buy: 'badge-success',
    sell: 'badge-danger',
    swap_out: 'badge-warning',
    swap_in: 'badge-warning',
    deposit: 'badge-info',
    withdrawal: 'badge-danger',
    transfer_in: 'badge-info',
    transfer_out: 'badge-danger',
    staking_reward: 'badge-success',
    mining_reward: 'badge-success',
    airdrop: 'badge-success',
    fee: 'badge-danger',
    other: 'badge-warning',
  };

  const labels: Record<string, string> = {
    buy: 'Buy',
    sell: 'Sell',
    swap_out: 'Swap Out',
    swap_in: 'Swap In',
    deposit: 'Deposit',
    withdrawal: 'Withdraw',
    transfer_in: 'Transfer In',
    transfer_out: 'Transfer Out',
    staking_reward: 'Reward',
    mining_reward: 'Mining',
    airdrop: 'Airdrop',
    fee: 'Fee',
    other: 'Other',
  };

  return (
    <span className={`badge ${colors[type] || 'badge-warning'}`}>
      {labels[type] || type}
    </span>
  );
}
