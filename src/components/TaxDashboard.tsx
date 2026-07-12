import React, { useState } from 'react';
import { FileText, Download, Receipt, AlertTriangle, FileCheck } from 'lucide-react';
import type { Transaction, Holding, PortfolioStats } from '../types';
import type { TaxEvent, IncomeEvent, TaxLossHarvestOpportunity } from '../types/index';
import { exportTaxSummaryCsv, exportForm8949Csv, downloadFile } from '../utils/exportEngine';

interface Props {
  transactions: Transaction[];
  holdings: Holding[];
  stats: PortfolioStats;
  taxEvents: TaxEvent[];
  incomeEvents: IncomeEvent[];
  lossOpportunities: TaxLossHarvestOpportunity[];
}

export default function TaxDashboard({ transactions, holdings, stats, taxEvents, incomeEvents, lossOpportunities }: Props) {
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());

  const years = Array.from(new Set(taxEvents.map(e => e.date.getFullYear()))).sort((a, b) => b - a);
  if (years.length === 0) years.push(new Date().getFullYear());

  const yearEvents = taxEvents.filter(e => e.date.getFullYear() === selectedYear);
  const yearIncome = incomeEvents.filter(e => e.date.getFullYear() === selectedYear);

  const shortGains = yearEvents.filter(e => e.term === 'short' && e.gain > 0).reduce((s, e) => s + e.gain, 0);
  const shortLosses = yearEvents.filter(e => e.term === 'short' && e.gain < 0).reduce((s, e) => s + e.gain, 0);
  const longGains = yearEvents.filter(e => e.term === 'long' && e.gain > 0).reduce((s, e) => s + e.gain, 0);
  const longLosses = yearEvents.filter(e => e.term === 'long' && e.gain < 0).reduce((s, e) => s + e.gain, 0);
  const totalIncome = yearIncome.reduce((s, e) => s + e.valueUsd, 0);

  const exportTaxCsv = () => {
    const csv = exportTaxSummaryCsv(yearEvents, yearIncome);
    downloadFile(csv, `tax-summary-${selectedYear}.csv`);
  };

  const export8949 = () => {
    const csv = exportForm8949Csv(yearEvents);
    downloadFile(csv, `form-8949-${selectedYear}.csv`);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-semibold text-white flex items-center gap-2">
          <Receipt className="w-6 h-6 text-lens-accent" />
          Tax Dashboard
        </h3>
        <select
          value={selectedYear}
          onChange={(e) => setSelectedYear(Number(e.target.value))}
          className="input-field w-32 py-2 px-3 text-sm"
        >
          {years.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      {/* Tax Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <TaxCard label="Short-Term Gains" value={shortGains} color="green" />
        <TaxCard label="Short-Term Losses" value={shortLosses} color="red" />
        <TaxCard label="Long-Term Gains" value={longGains} color="green" />
        <TaxCard label="Long-Term Losses" value={longLosses} color="red" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <div className="glass-card p-4 text-center">
          <p className="text-xs text-lens-muted uppercase">Net Short-Term</p>
          <p className={`text-xl font-bold ${shortGains + shortLosses >= 0 ? 'text-lens-success' : 'text-lens-danger'}`}>
            ${(shortGains + shortLosses).toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
        </div>
        <div className="glass-card p-4 text-center">
          <p className="text-xs text-lens-muted uppercase">Net Long-Term</p>
          <p className={`text-xl font-bold ${longGains + longLosses >= 0 ? 'text-lens-success' : 'text-lens-danger'}`}>
            ${(longGains + longLosses).toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
        </div>
        <div className="glass-card p-4 text-center">
          <p className="text-xs text-lens-muted uppercase">Taxable Income (Rewards)</p>
          <p className="text-xl font-bold text-lens-accent">
            ${totalIncome.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      {/* Tax-Loss Harvesting */}
      {lossOpportunities.length > 0 && (
        <div className="glass-card p-5 border-l-4 border-lens-warning">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-5 h-5 text-lens-warning" />
            <h4 className="font-semibold text-white">Tax-Loss Harvesting Opportunities</h4>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {lossOpportunities.map((opp, i) => (
              <div key={i} className="flex items-center justify-between p-3 bg-lens-bg rounded-lg">
                <div>
                  <p className="font-medium text-white">{opp.ticker} — {opp.assetName}</p>
                  <p className="text-xs text-lens-muted">
                    {opp.quantity.toFixed(4)} {opp.ticker} · {opp.daysHeld} days held · {opp.isLongTerm ? 'Long-term' : 'Short-term'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-lens-danger">
                    ${opp.unrealizedLoss.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </p>
                  <p className="text-xs text-lens-muted">unrealized loss</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Export Actions */}
      <div className="glass-card p-5">
        <h4 className="font-semibold text-white mb-4 flex items-center gap-2">
          <FileCheck className="w-5 h-5 text-lens-accent" />
          Export Tax Documents
        </h4>
        <div className="flex flex-wrap gap-3">
          <button onClick={exportTaxCsv} className="btn-secondary flex items-center gap-2">
            <Download className="w-4 h-4" />
            Tax Summary CSV
          </button>
          <button onClick={export8949} className="btn-secondary flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Form 8949 CSV
          </button>
        </div>
        <p className="text-xs text-lens-muted mt-3">
          <AlertTriangle className="w-3 h-3 inline mr-1" />
          These exports are for informational purposes. Consult a tax professional before filing.
        </p>
      </div>
    </div>
  );
}

function TaxCard({ label, value, color }: { label: string; value: number; color: 'green' | 'red' }) {
  return (
    <div className="glass-card p-4">
      <p className="text-xs text-lens-muted uppercase tracking-wider">{label}</p>
      <p className={`text-lg font-bold ${color === 'green' ? 'text-lens-success' : 'text-lens-danger'}`}>
        ${value.toLocaleString('en-US', { minimumFractionDigits: 2 })}
      </p>
    </div>
  );
}
