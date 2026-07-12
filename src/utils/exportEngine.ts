import type { Transaction, Holding, PortfolioStats } from '../types';
import type { TaxEvent, IncomeEvent } from '../types/index';

/**
 * Export engine: generate CSV/JSON/Tax files from portfolio data.
 */

function escapeCsv(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

function toCsv(rows: (string | number | null | undefined)[][]): string {
  return rows.map(row => row.map(escapeCsv).join(',')).join('\n');
}

// ─── Transaction Export ───

export function exportTransactionsCsv(transactions: Transaction[]): string {
  const headers = ['Date', 'Asset Name', 'Ticker', 'Type', 'Quantity', 'Price USD', 'Total USD', 'Fee', 'Fee Currency', 'Source', 'TX Hash', 'Notes', 'Confidence'];
  const rows = transactions.map(tx => [
    tx.date.toISOString(),
    tx.assetName,
    tx.ticker,
    tx.type,
    tx.quantity,
    tx.priceUsd,
    tx.totalUsd,
    tx.feeAmount,
    tx.feeCurrency,
    tx.source,
    tx.txHash,
    tx.notes,
    tx.confidence,
  ]);
  return toCsv([headers, ...rows]);
}

// ─── Holdings Export ───

export function exportHoldingsCsv(holdings: Holding[]): string {
  const headers = ['Ticker', 'Asset Name', 'Quantity', 'Avg Cost', 'Cost Basis', 'Current Price', 'Current Value', 'Unrealized PnL', 'Realized PnL', 'Total PnL', 'Allocation %', 'Total Fees'];
  const rows = holdings.map(h => [
    h.ticker,
    h.assetName,
    h.quantity,
    h.averageCost,
    h.costBasis,
    h.currentPrice,
    h.currentValue,
    h.unrealizedPnL,
    h.realizedPnL,
    h.totalPnL,
    h.allocationPercent,
    h.totalFees,
  ]);
  return toCsv([headers, ...rows]);
}

// ─── Tax CSV Export ───

export function exportTaxSummaryCsv(events: TaxEvent[], incomeEvents: IncomeEvent[]): string {
  const gainHeaders = ['Ticker', 'Date Sold', 'Date Acquired', 'Term', 'Quantity', 'Proceeds', 'Cost Basis', 'Gain/Loss'];
  const gainRows = events.map(ev => [
    ev.ticker,
    ev.sellDate.toISOString().split('T')[0],
    ev.buyDate.toISOString().split('T')[0],
    ev.term,
    ev.quantity,
    ev.proceeds.toFixed(2),
    ev.costBasis.toFixed(2),
    ev.gain.toFixed(2),
  ]);

  const incomeHeaders = ['Ticker', 'Date', 'Type', 'Quantity', 'Value USD'];
  const incomeRows = incomeEvents.map(inc => [
    inc.ticker,
    inc.date.toISOString().split('T')[0],
    inc.type,
    inc.quantity,
    inc.valueUsd.toFixed(2),
  ]);

  return [
    '=== CAPITAL GAINS / LOSSES ===',
    toCsv([gainHeaders, ...gainRows]),
    '',
    '=== INCOME EVENTS ===',
    toCsv([incomeHeaders, ...incomeRows]),
  ].join('\n');
}

// ─── Form 8949 Export ───

export function exportForm8949Csv(events: TaxEvent[]): string {
  const shortTerm = events.filter(e => e.term === 'short');
  const longTerm = events.filter(e => e.term === 'long');

  const lines: string[] = [];

  lines.push('FORM 8949 - SHORT TERM');
  lines.push(toCsv([['Description', 'Date Acquired', 'Date Sold', 'Proceeds', 'Cost Basis', 'Gain/Loss']]));
  for (const ev of shortTerm) {
    lines.push(toCsv([[ev.quantity.toFixed(8) + ' ' + ev.ticker, ev.buyDate.toLocaleDateString('en-US'), ev.sellDate.toLocaleDateString('en-US'), ev.proceeds.toFixed(2), ev.costBasis.toFixed(2), ev.gain.toFixed(2)]]));
  }

  lines.push('');
  lines.push('FORM 8949 - LONG TERM');
  lines.push(toCsv([['Description', 'Date Acquired', 'Date Sold', 'Proceeds', 'Cost Basis', 'Gain/Loss']]));
  for (const ev of longTerm) {
    lines.push(toCsv([[ev.quantity.toFixed(8) + ' ' + ev.ticker, ev.buyDate.toLocaleDateString('en-US'), ev.sellDate.toLocaleDateString('en-US'), ev.proceeds.toFixed(2), ev.costBasis.toFixed(2), ev.gain.toFixed(2)]]));
  }

  return lines.join('\n');
}

// ─── Full Portfolio JSON Export ───

export function exportPortfolioJson(
  holdings: Holding[],
  stats: PortfolioStats,
  transactions: Transaction[]
): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      stats: {
        totalValue: stats.totalValue,
        totalInvested: stats.totalInvested,
        totalReturn: stats.totalPnL,
        totalReturnPercent: stats.totalReturnPercent,
        totalFees: stats.totalFees,
        assetCount: stats.assetCount,
        transactionCount: stats.transactionCount,
      },
      holdings: holdings.map(h => ({
        ticker: h.ticker,
        assetName: h.assetName,
        quantity: h.quantity,
        averageCost: h.averageCost,
        costBasis: h.costBasis,
        currentPrice: h.currentPrice,
        currentValue: h.currentValue,
        unrealizedPnL: h.unrealizedPnL,
        realizedPnL: h.realizedPnL,
        totalPnL: h.totalPnL,
        allocationPercent: h.allocationPercent,
      })),
      transactions: transactions.map(t => ({
        date: t.date.toISOString(),
        ticker: t.ticker,
        type: t.type,
        quantity: t.quantity,
        priceUsd: t.priceUsd,
        totalUsd: t.totalUsd,
        feeAmount: t.feeAmount,
        notes: t.notes,
      })),
    },
    null,
    2
  );
}

// ─── Download helper ───

export function downloadFile(content: string, filename: string, mimeType = 'text/csv') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
