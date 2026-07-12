import React from 'react';
import { GitGraph, AlertTriangle } from 'lucide-react';
import type { CorrelationCell } from '../types/index';

interface Props {
  tickers: string[];
  matrix: CorrelationCell[][];
  risks: { tickerA: string; tickerB: string; correlation: number }[];
}

export default function CorrelationMatrix({ tickers, matrix, risks }: Props) {
  if (tickers.length < 2) {
    return (
      <div className="glass-card p-8 text-center">
        <GitGraph className="w-12 h-12 text-lens-muted mx-auto mb-4" />
        <p className="text-lens-muted">Need at least 2 assets for correlation analysis.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-semibold text-white flex items-center gap-2">
          <GitGraph className="w-6 h-6 text-lens-accent" />
          Correlation Matrix
        </h3>
        <p className="text-sm text-lens-muted">
          {tickers.length} assets analyzed
        </p>
      </div>

      {/* Heatmap */}
      <div className="glass-card p-4 overflow-x-auto">
        <div className="inline-block">
          {/* Header row */}
          <div className="flex">
            <div className="w-16 flex-shrink-0" /> {/* corner cell */}
            {tickers.map(t => (
              <div key={t} className="w-14 h-10 flex items-center justify-center text-xs font-medium text-lens-muted rotate-0">
                {t}
              </div>
            ))}
          </div>

          {/* Data rows */}
          {matrix.map((row, i) => (
            <div key={tickers[i]} className="flex">
              <div className="w-16 h-14 flex items-center justify-center text-xs font-medium text-lens-muted">
                {tickers[i]}
              </div>
              {row.map((cell, j) => {
                const isDiagonal = i === j;
                const intensity = Math.abs(cell.correlation);
                const isPositive = cell.correlation >= 0;

                let bgColor: string;
                if (isDiagonal) {
                  bgColor = 'rgba(6, 182, 212, 0.3)';
                } else if (isPositive) {
                  bgColor = `rgba(16, 185, 129, ${intensity * 0.5 + 0.1})`;
                } else {
                  bgColor = `rgba(239, 68, 68, ${intensity * 0.5 + 0.1})`;
                }

                return (
                  <div
                    key={`${i}-${j}`}
                    className="w-14 h-14 flex items-center justify-center text-xs font-medium cursor-help transition-all hover:scale-110 hover:z-10"
                    style={{ backgroundColor: bgColor }}
                    title={`${cell.tickerA} ↔ ${cell.tickerB}: ${(cell.correlation * 100).toFixed(0)}%${cell.sampleSize > 0 ? ` (n=${cell.sampleSize})` : ' (estimated)'}`}
                  >
                    <span className={isDiagonal ? 'text-cyan-400' : isPositive ? 'text-emerald-300' : 'text-red-300'}>
                      {cell.correlation.toFixed(2)}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 mt-4 text-xs text-lens-muted">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: 'rgba(16, 185, 129, 0.6)' }} />
            <span>Positive</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: 'rgba(239, 68, 68, 0.6)' }} />
            <span>Negative</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: 'rgba(6, 182, 212, 0.3)' }} />
            <span>Self (1.0)</span>
          </div>
        </div>
      </div>

      {/* Concentration Risk Alerts */}
      {risks.length > 0 && (
        <div className="glass-card p-5 border-l-4 border-lens-warning">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-5 h-5 text-lens-warning" />
            <h4 className="font-semibold text-white">Hidden Concentration Risk</h4>
          </div>
          <p className="text-sm text-lens-muted mb-3">
            These asset pairs move together more than 75% of the time. Consider if you want this much overlap.
          </p>
          <div className="space-y-2">
            {risks.slice(0, 5).map((risk, i) => (
              <div key={i} className="flex items-center justify-between p-3 bg-lens-bg rounded-lg">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-white">{risk.tickerA}</span>
                  <span className="text-xs text-lens-muted">↔</span>
                  <span className="text-sm font-medium text-white">{risk.tickerB}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-24 h-2 bg-lens-border rounded-full overflow-hidden">
                    <div
                      className="h-full bg-lens-warning rounded-full"
                      style={{ width: `${Math.abs(risk.correlation) * 100}%` }}
                    />
                  </div>
                  <span className="text-sm font-semibold text-lens-warning">
                    {(risk.correlation * 100).toFixed(0)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
