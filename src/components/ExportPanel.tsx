import React from 'react';
import { Download, FileText, Database, Code, FileOutput } from 'lucide-react';
import type { Transaction, Holding, PortfolioStats } from '../types';
import type { TaxEvent, IncomeEvent } from '../types/index';
import { exportTransactionsCsv, exportHoldingsCsv, exportTaxSummaryCsv, exportPortfolioJson, downloadFile } from '../utils/exportEngine';
import { generatePDFReport } from '../utils/pdfReport';

interface Props {
  transactions: Transaction[];
  holdings: Holding[];
  stats: PortfolioStats;
  taxEvents: TaxEvent[];
  incomeEvents: IncomeEvent[];
}

export default function ExportPanel({ transactions, holdings, stats, taxEvents, incomeEvents }: Props) {
  const handleExportTx = () => {
    const csv = exportTransactionsCsv(transactions);
    downloadFile(csv, `portfolio-lens-transactions-${new Date().toISOString().split('T')[0]}.csv`);
  };

  const handleExportHoldings = () => {
    const csv = exportHoldingsCsv(holdings);
    downloadFile(csv, `portfolio-lens-holdings-${new Date().toISOString().split('T')[0]}.csv`);
  };

  const handleExportTax = () => {
    const csv = exportTaxSummaryCsv(taxEvents, incomeEvents);
    downloadFile(csv, `portfolio-lens-tax-${new Date().toISOString().split('T')[0]}.csv`);
  };

  const handleExportJson = () => {
    const json = exportPortfolioJson(holdings, stats, transactions);
    downloadFile(json, `portfolio-lens-export-${new Date().toISOString().split('T')[0]}.json`, 'application/json');
  };

  const handleExportPDF = () => {
    generatePDFReport(holdings, stats, transactions, {
      title: 'Portfolio Lens Report',
      includeHoldings: true,
      includeTransactions: true,
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <h3 className="text-xl font-semibold text-white flex items-center gap-2">
        <Download className="w-6 h-6 text-lens-accent" />
        Export & Reporting
      </h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ExportCard
          title="Transaction History"
          description="All transactions with full metadata. Import into Excel or Google Sheets."
          icon={Database}
          onClick={handleExportTx}
          format="CSV"
          rows={transactions.length}
        />
        <ExportCard
          title="Holdings Snapshot"
          description="Current positions with cost basis, P&L, and allocation."
          icon={FileText}
          onClick={handleExportHoldings}
          format="CSV"
          rows={holdings.length}
        />
        <ExportCard
          title="Tax Summary"
          description="Capital gains/losses and income events for your accountant."
          icon={FileText}
          onClick={handleExportTax}
          format="CSV"
          rows={taxEvents.length + incomeEvents.length}
        />
        <ExportCard
          title="Full Portfolio JSON"
          description="Complete structured export for backup or custom analysis."
          icon={Code}
          onClick={handleExportJson}
          format="JSON"
          rows={1}
        />
        <ExportCard
          title="PDF Report"
          description="Professional print-ready portfolio report. Opens in a new tab for print-to-PDF."
          icon={FileOutput}
          onClick={handleExportPDF}
          format="PDF"
          rows={1}
        />
      </div>

      <div className="glass-card p-5">
        <h4 className="font-semibold text-white mb-2">What's Included</h4>
        <ul className="space-y-2 text-sm text-lens-muted">
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-lens-accent" />
            All transaction data with original CSV row references
          </li>
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-lens-accent" />
            FIFO-calculated cost basis per lot
          </li>
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-lens-accent" />
            Short-term vs long-term gain categorization
          </li>
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-lens-accent" />
            Income events (staking, mining, airdrops) with fair market value
          </li>
        </ul>
      </div>
    </div>
  );
}

function ExportCard({ title, description, icon: Icon, onClick, format, rows }: {
  title: string;
  description: string;
  icon: React.ElementType;
  onClick: () => void;
  format: string;
  rows: number;
}) {
  return (
    <div className="glass-card p-5 hover:border-lens-accent/30 transition-all">
      <div className="flex items-start justify-between mb-3">
        <div className="p-2 rounded-lg bg-lens-accent/10">
          <Icon className="w-5 h-5 text-lens-accent" />
        </div>
        <span className="text-xs font-medium px-2 py-1 rounded bg-lens-bg text-lens-muted">
          {format}
        </span>
      </div>
      <h4 className="font-semibold text-white mb-1">{title}</h4>
      <p className="text-sm text-lens-muted mb-4">{description}</p>
      <div className="flex items-center justify-between">
        <span className="text-xs text-lens-muted">{rows} record{rows !== 1 ? 's' : ''}</span>
        <button onClick={onClick} className="btn-secondary text-sm py-2 px-4 flex items-center gap-2">
          <Download className="w-4 h-4" />
          Export
        </button>
      </div>
    </div>
  );
}
