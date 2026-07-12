import React, { useState, useMemo } from 'react';
import {
  TrendingUp, PieChart, Shield, Brain, DollarSign, Clock, Receipt
} from 'lucide-react';
import { format, differenceInDays } from 'date-fns';
import type { Holding, PortfolioStats, Transaction } from '../types';

interface Props {
  holdings: Holding[];
  stats: PortfolioStats;
  transactions: Transaction[];
}

type LensTab = 'performance' | 'allocation' | 'risk' | 'behavior' | 'fees' | 'timing' | 'tax';

const LENS_CONFIG: { key: LensTab; label: string; icon: React.ElementType; description: string }[] = [
  { key: 'performance', label: 'Performance', icon: TrendingUp, description: 'Which assets won or lost the most' },
  { key: 'allocation', label: 'Allocation', icon: PieChart, description: 'Where your money is concentrated' },
  { key: 'risk', label: 'Risk', icon: Shield, description: 'Portfolio concentration and exposure' },
  { key: 'behavior', label: 'Behavior', icon: Brain, description: 'Your trading habits and patterns' },
  { key: 'fees', label: 'Fees', icon: DollarSign, description: 'Cost of trading over time' },
  { key: 'timing', label: 'Timing', icon: Clock, description: 'When you bought and sold' },
  { key: 'tax', label: 'Tax Prep', icon: Receipt, description: 'Taxable events and holding periods' },
];

export default function Lenses({ holdings, stats, transactions }: Props) {
  const [activeLens, setActiveLens] = useState<LensTab>('performance');

  const performanceData = useMemo(() => {
    const sorted = [...holdings].sort((a, b) => b.totalPnL - a.totalPnL);
    return {
      winners: sorted.filter(h => h.totalPnL > 0).slice(0, 5),
      losers: sorted.filter(h => h.totalPnL < 0).slice(0, 5),
    };
  }, [holdings]);

  const allocationData = useMemo(() => {
    const total = holdings.reduce((s, h) => s + h.currentValue, 0);
    return holdings.map(h => ({
      ...h,
      pct: total > 0 ? (h.currentValue / total) * 100 : 0,
    }));
  }, [holdings]);

  const riskData = useMemo(() => {
    const totalValue = stats.totalValue;
    const top3 = [...holdings].sort((a, b) => b.currentValue - a.currentValue).slice(0, 3);
    const top3Pct = top3.reduce((s, h) => s + h.currentValue, 0) / totalValue * 100;
    return { top3, top3Pct, totalValue };
  }, [holdings, stats]);

  const behaviorData = useMemo(() => {
    const buys = transactions.filter(t => t.type === 'buy');
    const sells = transactions.filter(t => t.type === 'sell');
    const totalTx = transactions.length;
    const buyTx = buys.length;
    const sellTx = sells.length;
    const avgBuySize = buys.length > 0 ? buys.reduce((s, t) => s + (t.totalUsd || 0), 0) / buys.length : 0;

    const byMonth: Record<string, number> = {};
    for (const tx of transactions) {
      const key = format(tx.date, 'yyyy-MM');
      byMonth[key] = (byMonth[key] || 0) + 1;
    }
    const mostActiveMonth = Object.entries(byMonth).sort((a, b) => b[1] - a[1])[0];

    const holdTimes: number[] = [];
    const buyMap = new Map<string, Transaction[]>();
    for (const tx of transactions) {
      if (tx.type === 'buy' || tx.type === 'deposit') {
        if (!buyMap.has(tx.ticker)) buyMap.set(tx.ticker, []);
        buyMap.get(tx.ticker)!.push(tx);
      }
    }
    for (const tx of transactions) {
      if (tx.type === 'sell' || tx.type === 'withdrawal') {
        const buys = buyMap.get(tx.ticker) || [];
        if (buys.length > 0) {
          const firstBuy = buys[0];
          holdTimes.push(differenceInDays(tx.date, firstBuy.date));
        }
      }
    }
    const avgHoldTime = holdTimes.length > 0 ? holdTimes.reduce((a, b) => a + b, 0) / holdTimes.length : 0;

    return { totalTx, buyTx, sellTx, avgBuySize, mostActiveMonth, avgHoldTime };
  }, [transactions]);

  const feeData = useMemo(() => {
    const byAsset = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.feeAmount > 0) {
        byAsset.set(tx.ticker, (byAsset.get(tx.ticker) || 0) + tx.feeAmount);
      }
    }
    const sorted = Array.from(byAsset.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10);
    return { byAsset: sorted, total: stats.totalFees };
  }, [transactions, stats]);

  const timingData = useMemo(() => {
    const byMonth: Record<string, { buys: number; sells: number }> = {};
    for (const tx of transactions) {
      const key = format(tx.date, 'yyyy-MM');
      if (!byMonth[key]) byMonth[key] = { buys: 0, sells: 0 };
      if (tx.type === 'buy') byMonth[key].buys += tx.totalUsd || 0;
      if (tx.type === 'sell') byMonth[key].sells += tx.totalUsd || 0;
    }
    return { byMonth: Object.entries(byMonth).sort((a, b) => a[0].localeCompare(b[0])) };
  }, [transactions]);

  const taxData = useMemo(() => {
    const realizedGains = transactions.filter(t => (t.type === 'sell' || t.type === 'swap_out') && (t.totalUsd || 0) > 0);
    const realizedLosses = transactions.filter(t => (t.type === 'sell' || t.type === 'swap_out') && (t.totalUsd || 0) < 0);
    const incomeEvents = transactions.filter(t => t.type === 'staking_reward' || t.type === 'mining_reward' || t.type === 'airdrop');
    const shortTerm = realizedGains.filter(t => {
      const buy = transactions.find(b => b.ticker === t.ticker && (b.type === 'buy' || b.type === 'deposit') && b.date < t.date);
      return buy && differenceInDays(t.date, buy.date) < 365;
    });
    return { realizedGains, realizedLosses, incomeEvents, shortTerm };
  }, [transactions]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Lens Selector */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2">
        {LENS_CONFIG.map(lens => {
          const Icon = lens.icon;
          const isActive = activeLens === lens.key;
          return (
            <button
              key={lens.key}
              onClick={() => setActiveLens(lens.key)}
              className={`p-4 rounded-xl text-left transition-all duration-200 ${
                isActive
                  ? 'bg-[#06b6d4]/10 border border-[#06b6d4]/30 text-[#06b6d4]'
                  : 'bg-[#111827]/50 border border-[#1f2937] text-[#9ca3af] hover:border-[#06b6d4]/20'
              }`}
            >
              <Icon className={`w-5 h-5 mb-2 ${isActive ? 'text-[#06b6d4]' : 'text-[#6b7280]'}`} />
              <p className="font-medium text-sm text-white">{lens.label}</p>
              <p className="text-xs text-[#6b7280] mt-1">{lens.description}</p>
            </button>
          );
        })}
      </div>

      {/* Lens Content */}
      <div className="glass-card p-6 min-h-[400px]">
        {activeLens === 'performance' && (
          <div className="space-y-6">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#06b6d4]" />
              Performance Lens
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <p className="text-sm text-[#10b981] font-medium mb-3">Top Gainers</p>
                <div className="space-y-2">
                  {performanceData.winners.map(h => (
                    <div key={h.ticker} className="flex items-center justify-between p-3 bg-[#10b981]/10 rounded-lg border border-[#10b981]/20">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-[#10b981]/20 flex items-center justify-center text-xs font-bold text-[#10b981]">
                          {h.ticker.slice(0, 2)}
                        </div>
                        <div>
                          <p className="font-medium text-white">{h.ticker}</p>
                          <p className="text-xs text-[#9ca3af]">{h.quantity.toFixed(4)} units</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-[#10b981]">+${h.totalPnL.toLocaleString()}</p>
                        <p className="text-xs text-[#9ca3af]">{h.costBasis > 0 ? ((h.totalPnL / h.costBasis) * 100).toFixed(1) : 0}%</p>
                      </div>
                    </div>
                  ))}
                  {performanceData.winners.length === 0 && (
                    <p className="text-[#6b7280] text-sm">No winning positions yet.</p>
                  )}
                </div>
              </div>
              <div>
                <p className="text-sm text-[#ef4444] font-medium mb-3">Top Losers</p>
                <div className="space-y-2">
                  {performanceData.losers.map(h => (
                    <div key={h.ticker} className="flex items-center justify-between p-3 bg-[#ef4444]/10 rounded-lg border border-[#ef4444]/20">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-[#ef4444]/20 flex items-center justify-center text-xs font-bold text-[#ef4444]">
                          {h.ticker.slice(0, 2)}
                        </div>
                        <div>
                          <p className="font-medium text-white">{h.ticker}</p>
                          <p className="text-xs text-[#9ca3af]">{h.quantity.toFixed(4)} units</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-[#ef4444]">${h.totalPnL.toLocaleString()}</p>
                        <p className="text-xs text-[#9ca3af]">{h.costBasis > 0 ? ((h.totalPnL / h.costBasis) * 100).toFixed(1) : 0}%</p>
                      </div>
                    </div>
                  ))}
                  {performanceData.losers.length === 0 && (
                    <p className="text-[#6b7280] text-sm">No losing positions. Great job!</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeLens === 'allocation' && (
          <div className="space-y-6">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <PieChart className="w-5 h-5 text-[#06b6d4]" />
              Allocation Lens
            </h3>
            <div className="space-y-3">
              {allocationData.map(h => (
                <div key={h.ticker} className="flex items-center gap-4">
                  <div className="w-24 text-sm font-medium text-white">{h.ticker}</div>
                  <div className="flex-1 h-6 bg-[#1f2937] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#06b6d4] to-[#8b5cf6]"
                      style={{ width: `${Math.min(h.pct, 100)}%` }}
                    />
                  </div>
                  <div className="w-20 text-right text-sm text-[#9ca3af]">{h.pct.toFixed(1)}%</div>
                  <div className="w-28 text-right text-sm text-white">${h.currentValue.toLocaleString()}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeLens === 'risk' && (
          <div className="space-y-6">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Shield className="w-5 h-5 text-[#06b6d4]" />
              Risk Lens
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-[#111827] rounded-lg border border-[#1f2937]">
                <p className="text-sm text-[#6b7280]">Top 3 Concentration</p>
                <p className="text-2xl font-bold text-white mt-1">{riskData.top3Pct.toFixed(1)}%</p>
                <p className="text-xs text-[#9ca3af] mt-1">of portfolio in top 3 assets</p>
              </div>
              <div className="p-4 bg-[#111827] rounded-lg border border-[#1f2937]">
                <p className="text-sm text-[#6b7280]">Asset Count</p>
                <p className="text-2xl font-bold text-white mt-1">{holdings.length}</p>
                <p className="text-xs text-[#9ca3af] mt-1">different assets held</p>
              </div>
              <div className="p-4 bg-[#111827] rounded-lg border border-[#1f2937]">
                <p className="text-sm text-[#6b7280]">Underwater Positions</p>
                <p className="text-2xl font-bold text-[#ef4444] mt-1">{holdings.filter(h => h.unrealizedPnL < 0).length}</p>
                <p className="text-xs text-[#9ca3af] mt-1">assets currently at a loss</p>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-white">Top 3 Holdings</p>
              {riskData.top3.map(h => (
                <div key={h.ticker} className="flex items-center justify-between p-3 bg-[#111827] rounded-lg">
                  <span className="text-white font-medium">{h.ticker}</span>
                  <span className="text-[#9ca3af]">{h.allocationPercent.toFixed(1)}% · ${h.currentValue.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeLens === 'behavior' && (
          <div className="space-y-6">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Brain className="w-5 h-5 text-[#06b6d4]" />
              Behavior Lens
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-4 bg-[#111827] rounded-lg border border-[#1f2937]">
                <p className="text-sm text-[#6b7280]">Total Transactions</p>
                <p className="text-2xl font-bold text-white mt-1">{behaviorData.totalTx}</p>
              </div>
              <div className="p-4 bg-[#111827] rounded-lg border border-[#1f2937]">
                <p className="text-sm text-[#6b7280]">Buy vs Sell Ratio</p>
                <p className="text-2xl font-bold text-white mt-1">{behaviorData.buyTx}:{behaviorData.sellTx}</p>
              </div>
              <div className="p-4 bg-[#111827] rounded-lg border border-[#1f2937]">
                <p className="text-sm text-[#6b7280]">Avg Buy Size</p>
                <p className="text-2xl font-bold text-white mt-1">${behaviorData.avgBuySize.toFixed(0)}</p>
              </div>
              <div className="p-4 bg-[#111827] rounded-lg border border-[#1f2937]">
                <p className="text-sm text-[#6b7280]">Avg Hold Time</p>
                <p className="text-2xl font-bold text-white mt-1">{behaviorData.avgHoldTime.toFixed(0)}d</p>
              </div>
            </div>
            {behaviorData.mostActiveMonth && (
              <div className="p-4 bg-[#06b6d4]/10 rounded-lg border border-[#06b6d4]/30">
                <p className="text-sm text-[#06b6d4]">Most Active Month</p>
                <p className="text-lg font-bold text-white mt-1">
                  {behaviorData.mostActiveMonth[0]} — {behaviorData.mostActiveMonth[1]} transactions
                </p>
              </div>
            )}
          </div>
        )}

        {activeLens === 'fees' && (
          <div className="space-y-6">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-[#06b6d4]" />
              Fee Lens
            </h3>
            <div className="p-4 bg-[#111827] rounded-lg border border-[#1f2937]">
              <p className="text-sm text-[#6b7280]">Total Fees Paid</p>
              <p className="text-3xl font-bold text-[#f59e0b] mt-1">${feeData.total.toLocaleString()}</p>
              <p className="text-sm text-[#9ca3af] mt-1">
                {stats.totalInvested > 0 ? ((feeData.total / stats.totalInvested) * 100).toFixed(2) : 0}% of total invested
              </p>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-white">Top Fee Assets</p>
              {feeData.byAsset.map(([ticker, fees]) => (
                <div key={ticker} className="flex items-center justify-between p-3 bg-[#111827] rounded-lg">
                  <span className="text-white font-medium">{ticker}</span>
                  <span className="text-[#f59e0b]">${fees.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeLens === 'timing' && (
          <div className="space-y-6">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#06b6d4]" />
              Timing Lens
            </h3>
            <div className="space-y-2">
              {timingData.byMonth.map(([month, data]) => (
                <div key={month} className="flex items-center gap-4 p-3 bg-[#111827] rounded-lg">
                  <div className="w-24 text-sm text-white font-medium">{month}</div>
                  <div className="flex-1 flex items-center gap-2">
                    <div className="h-4 bg-[#10b981] rounded" style={{ width: `${Math.min((data.buys / 1000) * 100, 100)}%` }} />
                    <span className="text-xs text-[#10b981]">+${data.buys.toFixed(0)}</span>
                  </div>
                  <div className="flex-1 flex items-center gap-2">
                    <div className="h-4 bg-[#ef4444] rounded" style={{ width: `${Math.min((data.sells / 1000) * 100, 100)}%` }} />
                    <span className="text-xs text-[#ef4444]">-${data.sells.toFixed(0)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeLens === 'tax' && (
          <div className="space-y-6">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Receipt className="w-5 h-5 text-[#06b6d4]" />
              Tax Prep Lens
              <span className="text-xs text-[#6b7280] font-normal ml-2">(Not tax advice)</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-[#10b981]/10 rounded-lg border border-[#10b981]/20">
                <p className="text-sm text-[#10b981]">Realized Gains</p>
                <p className="text-xl font-bold text-white mt-1">${taxData.realizedGains.length} events</p>
              </div>
              <div className="p-4 bg-[#ef4444]/10 rounded-lg border border-[#ef4444]/20">
                <p className="text-sm text-[#ef4444]">Realized Losses</p>
                <p className="text-xl font-bold text-white mt-1">${taxData.realizedLosses.length} events</p>
              </div>
              <div className="p-4 bg-[#06b6d4]/10 rounded-lg border border-[#06b6d4]/20">
                <p className="text-sm text-[#06b6d4]">Income Events</p>
                <p className="text-xl font-bold text-white mt-1">{taxData.incomeEvents.length} events</p>
              </div>
            </div>
            <div className="p-4 bg-[#111827] rounded-lg border border-[#1f2937]">
              <p className="text-sm font-medium text-white mb-2">Realized P&L Summary</p>
              <p className="text-2xl font-bold text-white">${stats.totalRealizedPnL.toLocaleString()}</p>
              <p className="text-xs text-[#9ca3af] mt-1">
                {taxData.shortTerm.length} events may be short-term (&lt; 1 year)
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
