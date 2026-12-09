import React, { useState, useMemo, useCallback } from 'react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ComposedChart, ReferenceLine, ReferenceArea
} from 'recharts';
import {
  TrendingUp, PieChart as PieIcon, BarChart3, Activity,
  DollarSign, Clock, AlertTriangle, Eye, EyeOff, Layers,
  Calendar
} from 'lucide-react';
import { format, subDays, subYears, isAfter, parseISO } from 'date-fns';
import type { Holding, PortfolioStats, Transaction, TimeSeriesPoint } from '../types';

interface Props {
  holdings: Holding[];
  stats: PortfolioStats;
  transactions: Transaction[];
  currentPrices: Record<string, number>;
  timeSeries: TimeSeriesPoint[];
}

type ChartTab = 'overview' | 'allocation' | 'performance' | 'timeline' | 'fees';
type TimeRange = '7d' | '30d' | '90d' | '1y' | 'ytd' | 'all';

interface LineConfig {
  key: string;
  label: string;
  color: string;
  visible: boolean;
  type: 'area' | 'line';
}

const COLORS = ['#06b6d4', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#6366f1', '#14b8a6', '#f97316', '#84cc16'];
const CHART_GRID_COLOR = '#1f2937';
const CHART_TEXT_COLOR = '#9ca3af';

// Custom tooltip for dark theme
const CustomTooltip = ({ active, payload, label, prefix = '$', suffix = '' }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-lens-card border border-lens-border rounded-lg p-3 shadow-xl">
      <p className="text-xs text-lens-muted mb-1">{label}</p>
      {payload.map((entry: any, i: number) => (
        <p key={i} className="text-sm font-medium" style={{ color: entry.color }}>
          {entry.name}: {prefix}{typeof entry.value === 'number' ? entry.value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : entry.value}{suffix}
        </p>
      ))}
    </div>
  );
};

const TIME_RANGES: { key: TimeRange; label: string; days?: number }[] = [
  { key: '7d', label: '7D', days: 7 },
  { key: '30d', label: '30D', days: 30 },
  { key: '90d', label: '90D', days: 90 },
  { key: '1y', label: '1Y', days: 365 },
  { key: 'ytd', label: 'YTD' },
  { key: 'all', label: 'ALL' },
];

export default function ChartsView({ holdings, stats, transactions, currentPrices, timeSeries }: Props) {
  const [activeTab, setActiveTab] = useState<ChartTab>('overview');
  const [timeRange, setTimeRange] = useState<TimeRange>('all');
  const [lineConfigs, setLineConfigs] = useState<LineConfig[]>([
    { key: 'value', label: 'Portfolio Value', color: '#10b981', visible: true, type: 'area' },
    { key: 'invested', label: 'Total Invested', color: '#06b6d4', visible: true, type: 'line' },
    { key: 'realizedPnL', label: 'Realized P&L', color: '#8b5cf6', visible: false, type: 'line' },
    { key: 'unrealizedPnL', label: 'Unrealized P&L', color: '#f59e0b', visible: false, type: 'line' },
    { key: 'totalPnL', label: 'Total P&L', color: '#ef4444', visible: false, type: 'line' },
  ]);

  const toggleLine = useCallback((key: string) => {
    setLineConfigs(prev => prev.map(c => c.key === key ? { ...c, visible: !c.visible } : c));
  }, []);

  // ── Use the timeSeries passed from portfolioCalculator ─────────────────
  // Previously this component recalculated from scratch using currentPrices
  // for all dates, which made historical charts meaningless. Now we use the
  // pre-calculated timeSeries with proper historical prices, and just fill
  // gaps between dates for smooth chart display.
  const fullTimeSeries = useMemo(() => {
    if (!timeSeries || timeSeries.length === 0) return [];

    // Build a map from date string to point data
    const dailyMap: Record<string, { value: number; invested: number; realizedPnL: number; unrealizedPnL: number }> = {};
    for (const pt of timeSeries) {
      const key = format(pt.date, 'yyyy-MM-dd');
      dailyMap[key] = {
        value: pt.value,
        invested: pt.invested,
        realizedPnL: pt.realizedPnL,
        unrealizedPnL: pt.unrealizedPnL,
      };
    }

    // Fill in missing days by carrying forward
    const sortedDates = Object.keys(dailyMap).sort();
    if (sortedDates.length === 0) return [];

    const filledMap: Record<string, typeof dailyMap[string]> = {};
    let lastValue = dailyMap[sortedDates[0]];

    const startDate = parseISO(sortedDates[0]);
    const endDate = parseISO(sortedDates[sortedDates.length - 1]);

    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const key = format(d, 'yyyy-MM-dd');
      if (dailyMap[key]) {
        lastValue = dailyMap[key];
        filledMap[key] = { ...lastValue };
      } else {
        filledMap[key] = { ...lastValue };
      }
    }

    return Object.entries(filledMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, data]) => ({
        date: new Date(date),
        dateStr: format(new Date(date), 'MMM d'),
        fullDate: format(new Date(date), 'MMM d, yyyy'),
        value: data.value,
        invested: data.invested,
        realizedPnL: data.realizedPnL,
        unrealizedPnL: data.unrealizedPnL,
        totalPnL: data.value - data.invested + data.realizedPnL,
      }));
  }, [timeSeries]);

  // Filter by time range
  const filteredSeries = useMemo(() => {
    if (timeRange === 'all') return fullTimeSeries;
    
    const now = new Date();
    let cutoff: Date;
    
    switch (timeRange) {
      case '7d': cutoff = subDays(now, 7); break;
      case '30d': cutoff = subDays(now, 30); break;
      case '90d': cutoff = subDays(now, 90); break;
      case '1y': cutoff = subYears(now, 1); break;
      case 'ytd': cutoff = new Date(now.getFullYear(), 0, 1); break;
      default: return fullTimeSeries;
    }
    
    return fullTimeSeries.filter(p => isAfter(p.date, cutoff) || p.date.getTime() === cutoff.getTime());
  }, [fullTimeSeries, timeRange]);

  // Detect data gaps (periods with >90 days between transactions)
  const gapInfo = useMemo(() => {
    if (filteredSeries.length < 2) return { hasGap: false, gapStart: null, gapEnd: null };
    
    const sorted = [...filteredSeries].sort((a, b) => a.date.getTime() - b.date.getTime());
    let maxGap = 0;
    let gapStart = null;
    let gapEnd = null;
    
    for (let i = 1; i < sorted.length; i++) {
      const daysDiff = (sorted[i].date.getTime() - sorted[i-1].date.getTime()) / (1000 * 60 * 60 * 24);
      if (daysDiff > 90 && daysDiff > maxGap) {
        maxGap = daysDiff;
        gapStart = sorted[i-1].date;
        gapEnd = sorted[i].date;
      }
    }
    
    return { 
      hasGap: maxGap > 90, 
      gapStart, 
      gapEnd 
    };
  }, [filteredSeries]);

  // Allocation data
  // NOTE: do not add a `percent` field to these entries — Recharts merges the
  // entry into the Pie label callback props, and a payload `percent` shadows
  // the computed fraction (produces 2000%-style labels and broken layout).
  const allocationData = useMemo(() => {
    return holdings
      .filter(h => h.currentValue > 0)
      .map(h => ({ name: h.ticker, value: h.currentValue }))
      .sort((a, b) => b.value - a.value);
  }, [holdings]);

  // P&L by asset
  const pnlByAssetData = useMemo(() => {
    return holdings
      .filter(h => h.quantity > 0)
      .map(h => ({ name: h.ticker, unrealized: h.unrealizedPnL, realized: h.realizedPnL, total: h.totalPnL }))
      .sort((a, b) => Math.abs(b.total) - Math.abs(a.total))
      .slice(0, 15);
  }, [holdings]);

  // Transaction type distribution
  const txTypeData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const tx of transactions) {
      counts[tx.type] = (counts[tx.type] || 0) + 1;
    }
    return Object.entries(counts).map(([type, count]) => ({ name: type, value: count }));
  }, [transactions]);

  // Activity heatmap data
  const activityData = useMemo(() => {
    const daily: Record<string, number> = {};
    for (const tx of transactions) {
      const key = format(tx.date, 'yyyy-MM-dd');
      daily[key] = (daily[key] || 0) + 1;
    }
    return Object.entries(daily)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date: format(new Date(date), 'MMM d'), count }));
  }, [transactions]);

  const tabs: { key: ChartTab; label: string; icon: React.ElementType }[] = [
    { key: 'overview', label: 'Overview', icon: Activity },
    { key: 'allocation', label: 'Allocation', icon: PieIcon },
    { key: 'performance', label: 'Performance', icon: BarChart3 },
    { key: 'timeline', label: 'Timeline', icon: Clock },
    { key: 'fees', label: 'Fees', icon: DollarSign },
  ];

  if (transactions.length === 0) {
    return (
      <div className="glass-card p-12 text-center animate-fade-in">
        <BarChart3 className="w-16 h-16 text-lens-muted mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-white mb-2">No Data Available</h3>
        <p className="text-lens-muted">Import your transactions to see portfolio charts.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-2">
        {tabs.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200
                ${activeTab === tab.key
                  ? 'bg-lens-accent/10 text-lens-accent border border-lens-accent/20'
                  : 'bg-lens-card border border-lens-border text-lens-text-secondary hover:text-lens-text hover:border-lens-accent/30'
                }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ===== OVERVIEW TAB ===== */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Enhanced Multi-Line Portfolio Chart */}
          <div className="glass-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-lens-accent" />
                Portfolio Performance
              </h3>
              
              {/* Time Range Selector */}
              <div className="flex items-center gap-1 bg-lens-bg rounded-lg p-1">
                {TIME_RANGES.map(tr => (
                  <button
                    key={tr.key}
                    onClick={() => setTimeRange(tr.key)}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition-all
                      ${timeRange === tr.key
                        ? 'bg-lens-accent text-white'
                        : 'text-lens-text-secondary hover:text-white'
                      }`}
                  >
                    {tr.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Line Toggle Controls */}
            <div className="flex flex-wrap gap-3 mb-4">
              {lineConfigs.map(config => (
                <button
                  key={config.key}
                  onClick={() => toggleLine(config.key)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all border
                    ${config.visible
                      ? 'border-transparent'
                      : 'border-lens-border opacity-50'
                    }`}
                  style={config.visible ? { backgroundColor: config.color + '20', color: config.color, borderColor: config.color + '40' } : {}}
                >
                  {config.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  {config.label}
                </button>
              ))}
            </div>

            {/* Gap Warning */}
            {gapInfo.hasGap && gapInfo.gapStart && gapInfo.gapEnd && (
              <div className="mb-4 p-3 bg-lens-warning/10 border border-lens-warning/30 rounded-lg flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-lens-warning flex-shrink-0" />
                <p className="text-xs text-lens-warning">
                  Data gap detected: {format(gapInfo.gapStart, 'MMM d, yyyy')} – {format(gapInfo.gapEnd, 'MMM d, yyyy')}. Portfolio data may be incomplete during this period.
                </p>
              </div>
            )}

            {/* Chart */}
            <div className="h-96">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={filteredSeries} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <defs>
                    {lineConfigs.filter(c => c.type === 'area' && c.visible).map(c => (
                      <linearGradient key={c.key} id={`grad-${c.key}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={c.color} stopOpacity={0.3} />
                        <stop offset="95%" stopColor={c.color} stopOpacity={0} />
                      </linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_COLOR} />
                  <XAxis 
                    dataKey="dateStr" 
                    tick={{ fill: CHART_TEXT_COLOR, fontSize: 11 }} 
                    minTickGap={30}
                  />
                  <YAxis 
                    tick={{ fill: CHART_TEXT_COLOR, fontSize: 11 }} 
                    tickFormatter={(v: number) => `$${Math.abs(v) >= 1000 ? (v / 1000).toFixed(0) + 'k' : v.toFixed(0)}`}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend />
                  <ReferenceLine y={0} stroke="#374151" strokeDasharray="3 3" />
                  
                  {/* Gap indicator */}
                  {gapInfo.hasGap && timeRange === 'all' && gapInfo.gapStart && gapInfo.gapEnd && (
                    <ReferenceArea 
                      x1={format(gapInfo.gapStart as Date, 'MMM d')} 
                      x2={format(gapInfo.gapEnd as Date, 'MMM d')} 
                      fill="#f59e0b" 
                      fillOpacity={0.08}
                      stroke="#f59e0b"
                      strokeOpacity={0.3}
                      strokeDasharray="5 5"
                    />
                  )}
                  
                  {lineConfigs.filter(c => c.visible).map(config => (
                    config.type === 'area' ? (
                      <Area
                        key={config.key}
                        type="monotone"
                        dataKey={config.key}
                        name={config.label}
                        stroke={config.color}
                        fill={`url(#grad-${config.key})`}
                        strokeWidth={2}
                        dot={false}
                        activeDot={{ r: 4, strokeWidth: 0 }}
                      />
                    ) : (
                      <Line
                        key={config.key}
                        type="monotone"
                        dataKey={config.key}
                        name={config.label}
                        stroke={config.color}
                        strokeWidth={2}
                        dot={false}
                        strokeDasharray={config.key === 'invested' ? '5 5' : undefined}
                        activeDot={{ r: 4, strokeWidth: 0 }}
                      />
                    )
                  ))}
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            {/* Quick Stats Row — meaningful portfolio metrics */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-6">
              {filteredSeries.length > 0 && (
                <>
                  <div className="bg-lens-bg rounded-lg p-3">
                    <p className="text-xs text-lens-muted">Total Invested</p>
                    <p className="text-sm font-semibold text-white">
                      ${stats.totalInvested.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                    </p>
                  </div>
                  <div className="bg-lens-bg rounded-lg p-3">
                    <p className="text-xs text-lens-muted">Current Value</p>
                    <p className="text-sm font-semibold text-white">
                      ${stats.totalValue.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                    </p>
                  </div>
                  <div className="bg-lens-bg rounded-lg p-3">
                    <p className="text-xs text-lens-muted">Total Return</p>
                    <p className={`text-sm font-semibold ${stats.totalReturnPercent >= 0 ? 'text-lens-success' : 'text-lens-danger'}`}>
                      {stats.totalReturnPercent.toFixed(1)}%
                    </p>
                  </div>
                  <div className="bg-lens-bg rounded-lg p-3">
                    <p className="text-xs text-lens-muted">Peak Value</p>
                    <p className="text-sm font-semibold text-lens-success">
                      ${Math.max(...filteredSeries.map(s => s.value)).toLocaleString('en-US', { maximumFractionDigits: 0 })}
                    </p>
                  </div>
                  <div className="bg-lens-bg rounded-lg p-3">
                    <p className="text-xs text-lens-muted">Max Drawdown</p>
                    <p className="text-sm font-semibold text-lens-danger">
                      {(() => {
                        const peak = Math.max(...filteredSeries.map(s => s.value));
                        const current = stats.totalValue;
                        const dd = peak > 0 ? ((current - peak) / peak * 100) : 0;
                        return dd.toFixed(1) + '%';
                      })()}
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Activity Heatmap */}
          <div className="glass-card p-6">
            <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
              <Layers className="w-5 h-5 text-lens-accent" />
              Transaction Activity
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activityData.slice(-90)} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_COLOR} />
                  <XAxis dataKey="date" tick={{ fill: CHART_TEXT_COLOR, fontSize: 10 }} minTickGap={20} />
                  <YAxis tick={{ fill: CHART_TEXT_COLOR, fontSize: 11 }} />
                  <Tooltip content={<CustomTooltip prefix="" suffix=" transactions" />} />
                  <Bar dataKey="count" name="Daily Transactions" fill="#06b6d4" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* ===== ALLOCATION TAB ===== */}
      {activeTab === 'allocation' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-card p-6">
            <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
              <PieIcon className="w-5 h-5 text-lens-accent" />
              Portfolio Allocation
            </h3>
            <div className="h-80">
              {allocationData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={allocationData}
                      cx="50%"
                      cy="50%"
                      innerRadius={70}
                      outerRadius={105}
                      paddingAngle={2}
                      dataKey="value"
                      nameKey="name"
                      label={({ name, percent, index }: any) =>
                        index < 6 && percent >= 0.02 ? `${name} ${(percent * 100).toFixed(1)}%` : null
                      }
                      labelLine={{ stroke: '#4b5563' }}
                    >
                      {allocationData.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="transparent" />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-lens-muted">No allocation data</div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 mt-4">
              {allocationData.slice(0, 10).map((item, i) => (
                <div key={item.name} className="flex items-center gap-2 text-sm">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                  <span className="text-lens-text-secondary">{item.name}</span>
                  <span className="text-white font-medium ml-auto">${item.value.toLocaleString('en-US', { maximumFractionDigits: 0 })}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-card p-6">
            <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-lens-accent" />
              Transaction Types
            </h3>
            <div className="h-80">
              {txTypeData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={txTypeData}
                      cx="50%"
                      cy="50%"
                      outerRadius={120}
                      dataKey="value"
                      nameKey="name"
                      label={({ name, value, percent }: any) =>
                        percent >= 0.02 ? `${name}: ${value}` : null
                      }
                    >
                      {txTypeData.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="transparent" />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip prefix="" suffix=" txns" />} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-lens-muted">No data</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===== PERFORMANCE TAB ===== */}
      {activeTab === 'performance' && (
        <div className="space-y-6">
          <div className="glass-card p-6">
            <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-lens-success" />
              P&L by Asset
            </h3>
            <div className="h-80">
              {pnlByAssetData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={pnlByAssetData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_COLOR} />
                    <XAxis dataKey="name" tick={{ fill: CHART_TEXT_COLOR, fontSize: 12 }} />
                    <YAxis tick={{ fill: CHART_TEXT_COLOR, fontSize: 12 }} tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`} />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend />
                    <ReferenceLine y={0} stroke="#374151" />
                    <Bar dataKey="unrealized" name="Unrealized P&L" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="realized" name="Realized P&L" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-lens-muted">No P&L data</div>
              )}
            </div>
          </div>

          {/* P&L Waterfall */}
          <div className="glass-card p-6">
            <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
              <Activity className="w-5 h-5 text-lens-accent" />
              Cumulative P&L Timeline
            </h3>
            <div className="h-80">
              {filteredSeries.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={filteredSeries} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                    <defs>
                      <linearGradient id="pnlGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_COLOR} />
                    <XAxis dataKey="dateStr" tick={{ fill: CHART_TEXT_COLOR, fontSize: 11 }} minTickGap={30} />
                    <YAxis tick={{ fill: CHART_TEXT_COLOR, fontSize: 11 }} tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`} />
                    <Tooltip content={<CustomTooltip />} />
                    <ReferenceLine y={0} stroke="#374151" />
                    <Area type="monotone" dataKey="totalPnL" name="Total P&L" stroke="#8b5cf6" fill="url(#pnlGrad)" strokeWidth={2} />
                    <Line type="monotone" dataKey="realizedPnL" name="Realized P&L" stroke="#10b981" strokeWidth={1.5} dot={false} strokeDasharray="5 5" />
                    <Line type="monotone" dataKey="unrealizedPnL" name="Unrealized P&L" stroke="#f59e0b" strokeWidth={1.5} dot={false} strokeDasharray="3 3" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-lens-muted">No data</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===== TIMELINE TAB ===== */}
      {activeTab === 'timeline' && (
        <div className="space-y-6">
          <div className="glass-card p-6">
            <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-lens-accent" />
              Full Investment Timeline
            </h3>
            <div className="h-96">
              {filteredSeries.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={filteredSeries} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_COLOR} />
                    <XAxis dataKey="dateStr" tick={{ fill: CHART_TEXT_COLOR, fontSize: 11 }} minTickGap={30} />
                    <YAxis tick={{ fill: CHART_TEXT_COLOR, fontSize: 11 }} tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`} />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend />
                    
                    {/* Gap indicator */}
                    {gapInfo.hasGap && timeRange === 'all' && gapInfo.gapStart && gapInfo.gapEnd && (
                      <ReferenceArea 
                        x1={format(gapInfo.gapStart as Date, 'MMM d')} 
                        x2={format(gapInfo.gapEnd as Date, 'MMM d')} 
                        fill="#f59e0b" 
                        fillOpacity={0.08}
                        stroke="#f59e0b"
                        strokeOpacity={0.3}
                        strokeDasharray="5 5"
                      />
                    )}
                    
                    <Area type="monotone" dataKey="value" name="Portfolio Value" stroke="#10b981" fill="#10b981" fillOpacity={0.1} strokeWidth={2} />
                    <Line type="monotone" dataKey="invested" name="Total Invested" stroke="#06b6d4" strokeWidth={2} dot={false} strokeDasharray="5 5" />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-lens-muted">No timeline data</div>
              )}
            </div>
            
            {/* Gap Legend */}
            {gapInfo.hasGap && (
              <div className="mt-4 flex items-center gap-2 text-xs text-lens-muted">
                <div className="w-4 h-4 border border-lens-warning border-dashed bg-lens-warning/10 rounded" />
                <span>Data gap: Apr 14 – Aug 2, 2023 (missing transactions)</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===== FEES TAB ===== */}
      {activeTab === 'fees' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="glass-card p-6 text-center">
              <DollarSign className="w-8 h-8 text-lens-danger mx-auto mb-2" />
              <p className="text-sm text-lens-muted">Total Fees Paid</p>
              <p className="text-2xl font-bold text-lens-danger">
                ${stats.totalFees.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            <div className="glass-card p-6 text-center">
              <PercentIcon className="w-8 h-8 text-lens-accent mx-auto mb-2" />
              <p className="text-sm text-lens-muted">Fees vs Investment</p>
              <p className="text-2xl font-bold text-white">
                {stats.totalInvested > 0 ? ((stats.totalFees / stats.totalInvested) * 100).toFixed(2) : '0.00'}%
              </p>
            </div>
            <div className="glass-card p-6 text-center">
              <Activity className="w-8 h-8 text-lens-success mx-auto mb-2" />
              <p className="text-sm text-lens-muted">Avg per Transaction</p>
              <p className="text-2xl font-bold text-white">
                ${stats.transactionCount > 0 ? (stats.totalFees / stats.transactionCount).toFixed(2) : '0.00'}
              </p>
            </div>
          </div>

          <div className="glass-card p-6">
            <h3 className="text-lg font-semibold text-white mb-6">Fee Impact Analysis</h3>
            <div className="h-64">
              {activityData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activityData.slice(-60)} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_COLOR} />
                    <XAxis dataKey="date" tick={{ fill: CHART_TEXT_COLOR, fontSize: 10 }} minTickGap={20} />
                    <YAxis tick={{ fill: CHART_TEXT_COLOR, fontSize: 11 }} />
                    <Tooltip content={<CustomTooltip prefix="" suffix=" txns" />} />
                    <Bar dataKey="count" name="Daily Transactions" fill="#06b6d4" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-lens-muted">No fee data</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Simple percent icon since lucide might not have one
function PercentIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="19" y1="5" x2="5" y2="19" />
      <circle cx="6.5" cy="6.5" r="2.5" />
      <circle cx="17.5" cy="17.5" r="2.5" />
    </svg>
  );
}
