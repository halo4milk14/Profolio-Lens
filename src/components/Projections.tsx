import React, { useState, useMemo } from 'react';
import {
  TrendingUp, DollarSign, RefreshCw, ArrowRight, Target, FlaskConical
} from 'lucide-react';
import type { Holding, PortfolioStats } from '../types';

interface Props {
  holdings: Holding[];
  stats: PortfolioStats;
  currentPrices: Record<string, number>;
}

export default function Projections({ holdings, stats, currentPrices }: Props) {
  const [scenario, setScenario] = useState<'price_target' | 'pct_change' | 'dca' | 'rebalance'>('price_target');
  const [priceTargets, setPriceTargets] = useState<Record<string, number>>({});
  const [pctChange, setPctChange] = useState(25);
  const [dcaAmount, setDcaAmount] = useState(100);
  const [dcaFrequency, setDcaFrequency] = useState<'weekly' | 'monthly'>('monthly');
  const [dcaDuration, setDcaDuration] = useState(12);
  const [rebalanceTicker, setRebalanceTicker] = useState('');
  const [rebalanceTarget, setRebalanceTarget] = useState(50);

  const topHoldings = holdings.slice(0, 10);

  const priceTargetProjection = useMemo(() => {
    let newValue = 0;
    for (const h of holdings) {
      const target = priceTargets[h.ticker] || h.currentPrice;
      newValue += h.quantity * target;
    }
    const change = newValue - stats.totalValue;
    const changePct = stats.totalValue > 0 ? (change / stats.totalValue) * 100 : 0;
    return { newValue, change, changePct };
  }, [holdings, priceTargets, stats.totalValue]);

  const pctChangeProjection = useMemo(() => {
    const multiplier = 1 + pctChange / 100;
    const newValue = stats.totalValue * multiplier;
    const change = newValue - stats.totalValue;
    return { newValue, change, multiplier };
  }, [stats.totalValue, pctChange]);

  const dcaProjection = useMemo(() => {
    const totalInvested = dcaAmount * dcaDuration;
    const years = dcaDuration / (dcaFrequency === 'weekly' ? 52 : 12);
    const projectedValue = totalInvested * Math.pow(1.08, years); // Assume 8% annual return
    return { totalInvested, projectedValue, gain: projectedValue - totalInvested };
  }, [dcaAmount, dcaDuration, dcaFrequency]);

  const rebalanceProjection = useMemo(() => {
    if (!rebalanceTicker) return null;
    const holding = holdings.find(h => h.ticker === rebalanceTicker);
    if (!holding) return null;
    const currentValue = holding.currentValue;
    const targetValue = stats.totalValue * (rebalanceTarget / 100);
    const difference = targetValue - currentValue;
    return { currentValue, targetValue, difference, currentPct: holding.allocationPercent };
  }, [holdings, rebalanceTicker, rebalanceTarget, stats.totalValue]);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="glass-card p-6">
        <div className="flex items-center gap-3 mb-2">
          <FlaskConical className="w-6 h-6 text-[#06b6d4]" />
          <h2 className="text-xl font-bold text-white">What-If Projections</h2>
        </div>
        <p className="text-lens-muted">Simulate future scenarios to see how your portfolio might perform.</p>
      </div>

      {/* Scenario Selector */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { key: 'price_target' as const, label: 'Price Targets', icon: Target },
          { key: 'pct_change' as const, label: 'Percent Change', icon: TrendingUp },
          { key: 'dca' as const, label: 'DCA Simulator', icon: DollarSign },
          { key: 'rebalance' as const, label: 'Rebalance', icon: RefreshCw },
        ].map(s => (
          <button
            key={s.key}
            onClick={() => setScenario(s.key)}
            className={`p-4 rounded-xl text-left transition-all duration-200 ${
              scenario === s.key
                ? 'bg-[#06b6d4]/10 border border-[#06b6d4]/30'
                : 'bg-[#111827]/50 border border-[#1f2937] hover:border-[#06b6d4]/20'
            }`}
          >
            <s.icon className={`w-5 h-5 mb-2 ${scenario === s.key ? 'text-[#06b6d4]' : 'text-[#6b7280]'}`} />
            <p className="font-medium text-sm text-white">{s.label}</p>
          </button>
        ))}
      </div>

      {/* Scenario Content */}
      <div className="glass-card p-6">
        {scenario === 'price_target' && (
          <div className="space-y-6">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Target className="w-5 h-5 text-[#06b6d4]" />
              Price Target Projection
            </h3>
            <p className="text-sm text-[#9ca3af]">Set target prices for each asset to see projected portfolio value.</p>

            <div className="space-y-3">
              {topHoldings.map(h => (
                <div key={h.ticker} className="flex items-center gap-4">
                  <div className="w-20 text-sm font-medium text-white">{h.ticker}</div>
                  <div className="text-sm text-[#9ca3af] w-28">
                    Current: ${h.currentPrice.toLocaleString()}
                  </div>
                  <input
                    type="number"
                    step="any"
                    placeholder="Target price..."
                    value={priceTargets[h.ticker] || ''}
                    onChange={(e) => setPriceTargets({
                      ...priceTargets,
                      [h.ticker]: parseFloat(e.target.value) || 0
                    })}
                    className="input-field max-w-[200px]"
                  />
                  {priceTargets[h.ticker] > 0 && (
                    <span className={`text-sm ${
                      priceTargets[h.ticker] > h.currentPrice ? 'text-[#10b981]' : 'text-[#ef4444]'
                    }`}>
                      {priceTargets[h.ticker] > h.currentPrice ? '+' : ''}
                      {((priceTargets[h.ticker] - h.currentPrice) / h.currentPrice * 100).toFixed(1)}%
                    </span>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-6 p-4 bg-[#111827] rounded-lg border border-[#1f2937]">
              <p className="text-sm text-[#6b7280]">Projected Portfolio Value</p>
              <p className="text-3xl font-bold text-white mt-1">
                ${priceTargetProjection.newValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
              <div className="flex items-center gap-2 mt-2">
                <ArrowRight className="w-4 h-4 text-[#06b6d4]" />
                <span className={`text-lg font-medium ${
                  priceTargetProjection.change >= 0 ? 'text-[#10b981]' : 'text-[#ef4444]'
                }`}>
                  {priceTargetProjection.change >= 0 ? '+' : ''}
                  ${priceTargetProjection.change.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  ({priceTargetProjection.changePct >= 0 ? '+' : ''}
                  {priceTargetProjection.changePct.toFixed(1)}%)
                </span>
              </div>
            </div>
          </div>
        )}

        {scenario === 'pct_change' && (
          <div className="space-y-6">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#06b6d4]" />
              Portfolio Percent Change
            </h3>
            <p className="text-sm text-[#9ca3af]">See what happens if your entire portfolio moves by a percentage.</p>

            <div className="flex items-center gap-4">
              <input
                type="range"
                min="-50"
                max="100"
                value={pctChange}
                onChange={(e) => setPctChange(Number(e.target.value))}
                className="flex-1"
              />
              <div className="w-28 text-right">
                <input
                  type="number"
                  value={pctChange}
                  onChange={(e) => setPctChange(Number(e.target.value))}
                  className="input-field text-center"
                />
                <span className="text-sm text-[#9ca3af]">%</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-[#111827] rounded-lg border border-[#1f2937]">
                <p className="text-sm text-[#6b7280]">Current Value</p>
                <p className="text-2xl font-bold text-white mt-1">${stats.totalValue.toLocaleString()}</p>
              </div>
              <div className="p-4 bg-[#06b6d4]/10 rounded-lg border border-[#06b6d4]/30">
                <p className="text-sm text-[#06b6d4]">Projected Value</p>
                <p className="text-2xl font-bold text-white mt-1">${pctChangeProjection.newValue.toLocaleString()}</p>
                <p className="text-sm text-[#9ca3af] mt-1">
                  {pctChangeProjection.change >= 0 ? '+' : ''}
                  ${pctChangeProjection.change.toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        )}

        {scenario === 'dca' && (
          <div className="space-y-6">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-[#06b6d4]" />
              DCA Simulator
            </h3>
            <p className="text-sm text-[#9ca3af]">Simulate dollar-cost averaging into your portfolio.</p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-sm text-[#6b7280]">Amount per period</label>
                <input
                  type="number"
                  value={dcaAmount}
                  onChange={(e) => setDcaAmount(Number(e.target.value))}
                  className="input-field mt-1"
                />
              </div>
              <div>
                <label className="text-sm text-[#6b7280]">Frequency</label>
                <select
                  value={dcaFrequency}
                  onChange={(e) => setDcaFrequency(e.target.value as any)}
                  className="input-field mt-1"
                >
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
              <div>
                <label className="text-sm text-[#6b7280]">Number of periods</label>
                <input
                  type="number"
                  value={dcaDuration}
                  onChange={(e) => setDcaDuration(Number(e.target.value))}
                  className="input-field mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
              <div className="p-4 bg-[#111827] rounded-lg border border-[#1f2937]">
                <p className="text-sm text-[#6b7280]">Total Invested</p>
                <p className="text-2xl font-bold text-white mt-1">${dcaProjection.totalInvested.toLocaleString()}</p>
              </div>
              <div className="p-4 bg-[#06b6d4]/10 rounded-lg border border-[#06b6d4]/30">
                <p className="text-sm text-[#06b6d4]">Projected Value (8% annual)</p>
                <p className="text-2xl font-bold text-white mt-1">${dcaProjection.projectedValue.toLocaleString()}</p>
              </div>
              <div className="p-4 bg-[#10b981]/10 rounded-lg border border-[#10b981]/20">
                <p className="text-sm text-[#10b981]">Estimated Gain</p>
                <p className="text-2xl font-bold text-white mt-1">${dcaProjection.gain.toLocaleString()}</p>
              </div>
            </div>
          </div>
        )}

        {scenario === 'rebalance' && (
          <div className="space-y-6">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <RefreshCw className="w-5 h-5 text-[#06b6d4]" />
              Rebalance Simulator
            </h3>
            <p className="text-sm text-[#9ca3af]">See how much you'd need to buy or sell to reach a target allocation.</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm text-[#6b7280]">Select Asset</label>
                <select
                  value={rebalanceTicker}
                  onChange={(e) => setRebalanceTicker(e.target.value)}
                  className="input-field mt-1"
                >
                  <option value="">-- Select --</option>
                  {topHoldings.map(h => <option key={h.ticker} value={h.ticker}>{h.ticker}</option>)}
                </select>
              </div>
              <div>
                <label className="text-sm text-[#6b7280]">Target Allocation %</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={rebalanceTarget}
                  onChange={(e) => setRebalanceTarget(Number(e.target.value))}
                  className="input-field mt-1"
                />
              </div>
            </div>

            {rebalanceProjection && (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 bg-[#111827] rounded-lg border border-[#1f2937]">
                    <p className="text-sm text-[#6b7280]">Current Allocation</p>
                    <p className="text-2xl font-bold text-white mt-1">{rebalanceProjection.currentPct.toFixed(1)}%</p>
                  </div>
                  <div className="p-4 bg-[#06b6d4]/10 rounded-lg border border-[#06b6d4]/30">
                    <p className="text-sm text-[#06b6d4]">Target Allocation</p>
                    <p className="text-2xl font-bold text-white mt-1">{rebalanceTarget.toFixed(1)}%</p>
                  </div>
                  <div className="p-4 bg-[#f59e0b]/10 rounded-lg border border-[#f59e0b]/30">
                    <p className="text-sm text-[#f59e0b]">Adjustment Needed</p>
                    <p className="text-2xl font-bold text-white mt-1">
                      {rebalanceProjection.difference >= 0 ? '+' : ''}
                      ${rebalanceProjection.difference.toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
