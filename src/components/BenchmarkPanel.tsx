import React from 'react';
import { Scale, TrendingUp, TrendingDown, ArrowRight } from 'lucide-react';
import type { BenchmarkResult } from '../types/index';

interface Props {
  benchmarks: BenchmarkResult[];
  portfolioValue: number;
}

export default function BenchmarkPanel({ benchmarks, portfolioValue }: Props) {
  if (benchmarks.length === 0) {
    return (
      <div className="glass-card p-8 text-center">
        <Scale className="w-12 h-12 text-lens-muted mx-auto mb-4" />
        <p className="text-lens-muted">Import transactions to see benchmark comparisons.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-semibold text-white flex items-center gap-2">
          <Scale className="w-6 h-6 text-lens-accent" />
          Performance Benchmarking
        </h3>
        <p className="text-sm text-lens-muted">
          Your portfolio: <span className="text-white font-semibold">${portfolioValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {benchmarks.map(bench => {
          const isBetter = portfolioValue > bench.finalValue;
          const diffColor = isBetter ? 'text-lens-success' : 'text-lens-danger';
          const diffIcon = isBetter ? TrendingUp : TrendingDown;

          return (
            <div key={bench.name} className="glass-card p-5 hover:border-lens-accent/30 transition-all">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h4 className="font-semibold text-white">{bench.name}</h4>
                  <p className="text-xs text-lens-muted">{bench.description}</p>
                </div>
                <div className={`p-2 rounded-lg bg-lens-bg ${diffColor}`}>
                  {React.createElement(diffIcon, { className: 'w-5 h-5' })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-3">
                <div>
                  <p className="text-xs text-lens-muted">Final Value</p>
                  <p className="text-lg font-bold text-white">
                    ${bench.finalValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-lens-muted">Total Return</p>
                  <p className={`text-lg font-bold ${bench.totalReturnPercent >= 0 ? 'text-lens-success' : 'text-lens-danger'}`}>
                    {bench.totalReturnPercent >= 0 ? '+' : ''}{bench.totalReturnPercent.toFixed(2)}%
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 p-3 bg-lens-bg rounded-lg">
                <span className="text-xs text-lens-muted">vs Your Portfolio:</span>
                <span className={`text-sm font-semibold ${diffColor}`}>
                  {isBetter ? '+' : ''}{bench.vsPortfolioPercent.toFixed(1)}%
                </span>
                <ArrowRight className={`w-3 h-3 ${diffColor}`} />
                <span className={`text-sm font-semibold ${diffColor}`}>
                  ${Math.abs(bench.vsPortfolio).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
