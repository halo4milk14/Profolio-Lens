import React from 'react';
import { Activity, TrendingUp, TrendingDown, AlertTriangle, BarChart3, Gauge, Shield } from 'lucide-react';
import type { AdvancedMetrics } from '../types/index';

interface Props {
  metrics: AdvancedMetrics;
}

export default function AdvancedMetricsPanel({ metrics }: Props) {
  const isHealthy = metrics.sharpeRatio > 1;
  const isVolatile = metrics.volatility > 0.5;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-semibold text-white flex items-center gap-2">
          <Gauge className="w-6 h-6 text-lens-accent" />
          Advanced Portfolio Metrics
        </h3>
        <div className="flex items-center gap-2">
          {isHealthy && (
            <span className="badge badge-success flex items-center gap-1">
              <Shield className="w-3 h-3" />
              Good Risk/Return
            </span>
          )}
          {isVolatile && (
            <span className="badge badge-warning flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" />
              High Volatility
            </span>
          )}
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Sharpe Ratio"
          value={metrics.sharpeRatio.toFixed(2)}
          description="Risk-adjusted return. >1 is good, >2 is excellent."
          color={metrics.sharpeRatio >= 1 ? 'green' : metrics.sharpeRatio >= 0 ? 'yellow' : 'red'}
          icon={Activity}
        />
        <MetricCard
          label="Sortino Ratio"
          value={metrics.sortinoRatio.toFixed(2)}
          description="Downside risk-adjusted return. Higher is better."
          color={metrics.sortinoRatio >= 1 ? 'green' : 'yellow'}
          icon={BarChart3}
        />
        <MetricCard
          label="Volatility (Ann.)"
          value={`${(metrics.volatility * 100).toFixed(1)}%`}
          description="Standard deviation of daily returns, annualized."
          color={metrics.volatility < 0.3 ? 'green' : metrics.volatility < 0.6 ? 'yellow' : 'red'}
          icon={Activity}
        />
        <MetricCard
          label="Max Drawdown"
          value={`${metrics.maxDrawdownPercent.toFixed(1)}%`}
          description="Largest peak-to-trough decline."
          color={metrics.maxDrawdownPercent > -20 ? 'green' : metrics.maxDrawdownPercent > -40 ? 'yellow' : 'red'}
          icon={TrendingDown}
        />
        <MetricCard
          label="Calmar Ratio"
          value={metrics.calmarRatio.toFixed(2)}
          description="Return / Max Drawdown. Higher is better."
          color={metrics.calmarRatio >= 1 ? 'green' : 'yellow'}
          icon={Gauge}
        />
        <MetricCard
          label="Beta vs BTC"
          value={metrics.betaVsBtc !== null ? metrics.betaVsBtc.toFixed(2) : 'N/A'}
          description="How much your portfolio moves with BTC. 1 = same as BTC."
          color={metrics.betaVsBtc !== null && metrics.betaVsBtc < 1.2 ? 'green' : 'yellow'}
          icon={Activity}
        />
        <MetricCard
          label="Alpha vs BTC"
          value={metrics.alphaVsBtc !== null ? `${(metrics.alphaVsBtc * 100).toFixed(2)}%` : 'N/A'}
          description="Excess return over what BTC alone would give."
          color={metrics.alphaVsBtc !== null && metrics.alphaVsBtc > 0 ? 'green' : 'red'}
          icon={TrendingUp}
        />
        <MetricCard
          label="VaR (95%)"
          value={`${metrics.var95.toFixed(2)}%`}
          description="Worst expected daily loss 95% of the time."
          color={metrics.var95 > -3 ? 'green' : metrics.var95 > -7 ? 'yellow' : 'red'}
          icon={Shield}
        />
      </div>

      {/* Daily Return Stats */}
      <div className="glass-card p-6">
        <h4 className="text-lg font-semibold text-white mb-4">Daily Return Distribution</h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center">
            <p className="text-sm text-lens-muted">Avg Daily Return</p>
            <p className={`text-2xl font-bold ${metrics.avgDailyReturnPercent >= 0 ? 'text-lens-success' : 'text-lens-danger'}`}>
              {metrics.avgDailyReturnPercent >= 0 ? '+' : ''}{metrics.avgDailyReturnPercent.toFixed(2)}%
            </p>
          </div>
          <div className="text-center">
            <p className="text-sm text-lens-muted">Best Day</p>
            <p className="text-2xl font-bold text-lens-success">+{metrics.bestDay.toFixed(2)}%</p>
          </div>
          <div className="text-center">
            <p className="text-sm text-lens-muted">Worst Day</p>
            <p className="text-2xl font-bold text-lens-danger">{metrics.worstDay.toFixed(2)}%</p>
          </div>
          <div className="text-center">
            <p className="text-sm text-lens-muted">CVaR (95%)</p>
            <p className="text-2xl font-bold text-lens-danger">{metrics.cvar95.toFixed(2)}%</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricCard({ label, value, description, color, icon: Icon }: {
  label: string;
  value: string;
  description: string;
  color: 'green' | 'yellow' | 'red';
  icon: React.ElementType;
}) {
  const colorClasses = {
    green: 'from-emerald-500/20 to-emerald-600/10 text-emerald-400 border-emerald-500/20',
    yellow: 'from-amber-500/20 to-amber-600/10 text-amber-400 border-amber-500/20',
    red: 'from-red-500/20 to-red-600/10 text-red-400 border-red-500/20',
  };

  return (
    <div className={`glass-card p-4 border ${colorClasses[color]}`}>
      <div className="flex items-center gap-2 mb-2">
        <Icon className="w-4 h-4 opacity-70" />
        <p className="text-xs text-lens-muted uppercase tracking-wider">{label}</p>
      </div>
      <p className="text-2xl font-bold text-white">{value}</p>
      <p className="text-xs text-lens-muted mt-1 leading-relaxed">{description}</p>
    </div>
  );
}
