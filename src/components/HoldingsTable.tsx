import React, { useState } from 'react';
import { ArrowUpDown, TrendingUp, TrendingDown, RefreshCw } from 'lucide-react';
import type { Holding } from '../types';

interface Props {
  holdings: Holding[];
  onRefresh: () => void;
}

type SortKey = 'ticker' | 'quantity' | 'currentValue' | 'averageCost' | 'unrealizedPnL' | 'realizedPnL' | 'totalPnL' | 'allocationPercent';

export default function HoldingsTable({ holdings, onRefresh }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('currentValue');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [filter, setFilter] = useState('');

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const sorted = [...holdings]
    .filter(h => h.ticker.toLowerCase().includes(filter.toLowerCase()) || 
                 h.assetName.toLowerCase().includes(filter.toLowerCase()))
    .sort((a, b) => {
      const valA = a[sortKey];
      const valB = b[sortKey];
      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortDir === 'asc' ? valA - valB : valB - valA;
      }
      return sortDir === 'asc' 
        ? String(valA).localeCompare(String(valB))
        : String(valB).localeCompare(String(valA));
    });

  const SortIcon = ({ column }: { column: SortKey }) => {
    if (sortKey !== column) return <ArrowUpDown className="w-3 h-3 text-lens-muted" />;
    return sortDir === 'asc' 
      ? <TrendingUp className="w-3 h-3 text-lens-accent" />
      : <TrendingDown className="w-3 h-3 text-lens-accent" />;
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center justify-between gap-4">
        <input
          type="text"
          placeholder="Search assets..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="input-field max-w-sm"
        />
        <button onClick={onRefresh} className="btn-secondary flex items-center gap-2">
          <RefreshCw className="w-4 h-4" />
          Refresh Prices
        </button>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-lens-border bg-lens-bg/50">
                <th className="table-header cursor-pointer" onClick={() => handleSort('ticker')}>
                  <span className="flex items-center gap-1">Asset <SortIcon column="ticker" /></span>
                </th>
                <th className="table-header cursor-pointer text-right" onClick={() => handleSort('quantity')}>
                  <span className="flex items-center justify-end gap-1">Quantity <SortIcon column="quantity" /></span>
                </th>
                <th className="table-header cursor-pointer text-right" onClick={() => handleSort('averageCost')}>
                  <span className="flex items-center justify-end gap-1">Avg Cost <SortIcon column="averageCost" /></span>
                </th>
                <th className="table-header text-right">Current Price</th>
                <th className="table-header cursor-pointer text-right" onClick={() => handleSort('currentValue')}>
                  <span className="flex items-center justify-end gap-1">Value <SortIcon column="currentValue" /></span>
                </th>
                <th className="table-header text-right">Cost Basis</th>
                <th className="table-header cursor-pointer text-right" onClick={() => handleSort('unrealizedPnL')}>
                  <span className="flex items-center justify-end gap-1">Unrealized P&L <SortIcon column="unrealizedPnL" /></span>
                </th>
                <th className="table-header cursor-pointer text-right" onClick={() => handleSort('realizedPnL')}>
                  <span className="flex items-center justify-end gap-1">Realized P&L <SortIcon column="realizedPnL" /></span>
                </th>
                <th className="table-header cursor-pointer text-right" onClick={() => handleSort('totalPnL')}>
                  <span className="flex items-center justify-end gap-1">Total P&L <SortIcon column="totalPnL" /></span>
                </th>
                <th className="table-header cursor-pointer text-right" onClick={() => handleSort('allocationPercent')}>
                  <span className="flex items-center justify-end gap-1">Allocation <SortIcon column="allocationPercent" /></span>
                </th>
                <th className="table-header text-right">Fees</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map(h => (
                <tr key={h.ticker} className="border-b border-lens-border/50 hover:bg-lens-bg/30 transition-colors">
                  <td className="table-cell">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500/20 to-purple-500/20 
                        flex items-center justify-center text-xs font-bold text-lens-accent">
                        {h.ticker.slice(0, 2)}
                      </div>
                      <div>
                        <p className="font-medium text-white">{h.ticker}</p>
                        <p className="text-xs text-lens-muted">{h.assetName}</p>
                      </div>
                    </div>
                  </td>
                  <td className="table-cell text-right">
                    {h.quantity.toLocaleString('en-US', { maximumFractionDigits: 4 })}
                  </td>
                  <td className="table-cell text-right text-lens-text-secondary">
                    {h.averageCost > 0 ? `$${h.averageCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })}` : '--'}
                  </td>
                  <td className="table-cell text-right">
                    {h.currentPrice > 0 ? `$${h.currentPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })}` : '--'}
                  </td>
                  <td className="table-cell text-right font-medium">
                    ${h.currentValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="table-cell text-right text-lens-text-secondary">
                    ${h.costBasis.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className={`table-cell text-right ${h.unrealizedPnL >= 0 ? 'text-lens-success' : 'text-lens-danger'}`}>
                    {h.unrealizedPnL >= 0 ? '+' : ''}
                    ${h.unrealizedPnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className={`table-cell text-right ${h.realizedPnL >= 0 ? 'text-lens-success' : 'text-lens-danger'}`}>
                    {h.realizedPnL >= 0 ? '+' : ''}
                    ${h.realizedPnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className={`table-cell text-right font-medium ${h.totalPnL >= 0 ? 'text-lens-success' : 'text-lens-danger'}`}>
                    {h.totalPnL >= 0 ? '+' : ''}
                    ${h.totalPnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="table-cell text-right">
                    <div className="flex items-center justify-end gap-2">
                      <div className="w-16 h-2 bg-lens-border rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-gradient-to-r from-cyan-500 to-purple-500 rounded-full"
                          style={{ width: `${Math.min(h.allocationPercent, 100)}%` }}
                        />
                      </div>
                      <span className="text-xs text-lens-muted w-10">{h.allocationPercent.toFixed(1)}%</span>
                    </div>
                  </td>
                  <td className="table-cell text-right text-lens-muted">
                    ${h.totalFees.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
