import type { Transaction, Holding, PortfolioStats } from '../types';

/**
 * PDF Report Generator
 * Uses the browser's native print-to-PDF capability via a styled HTML document.
 * No heavy jsPDF dependency needed — we generate a clean print-friendly page.
 */

export interface PDFReportOptions {
  title?: string;
  includeHoldings?: boolean;
  includeTransactions?: boolean;
  includeTaxSummary?: boolean;
  period?: string;
}

export function generatePDFReport(
  holdings: Holding[],
  stats: PortfolioStats,
  transactions: Transaction[],
  options: PDFReportOptions = {}
): void {
  const {
    title = 'Portfolio Lens Report',
    includeHoldings = true,
    includeTransactions = true,
    period = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
  } = options;

  const reportHTML = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <style>
    @page { size: A4; margin: 20mm; }
    * { box-sizing: border-box; }
    body { 
      font-family: 'Segoe UI', system-ui, sans-serif; 
      color: #1a1a2e; 
      line-height: 1.6; 
      margin: 0; 
      padding: 0;
      background: white;
    }
    .header { 
      text-align: center; 
      padding: 30px 0; 
      border-bottom: 3px solid #06b6d4;
      margin-bottom: 30px;
    }
    .header h1 { 
      font-size: 28px; 
      font-weight: 800; 
      color: #1a1a2e; 
      margin: 0;
      letter-spacing: -0.5px;
    }
    .header .subtitle { 
      color: #6b7280; 
      font-size: 14px; 
      margin-top: 5px;
    }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 15px;
      margin-bottom: 30px;
    }
    .summary-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 15px;
      text-align: center;
    }
    .summary-card .label {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #6b7280;
      margin-bottom: 5px;
    }
    .summary-card .value {
      font-size: 20px;
      font-weight: 700;
      color: #1a1a2e;
    }
    .positive { color: #10b981 !important; }
    .negative { color: #ef4444 !important; }
    h2 { 
      font-size: 18px; 
      font-weight: 700; 
      color: #1a1a2e; 
      margin: 25px 0 15px;
      padding-bottom: 8px;
      border-bottom: 2px solid #06b6d4;
    }
    table { 
      width: 100%; 
      border-collapse: collapse; 
      font-size: 12px;
      margin-bottom: 20px;
    }
    th { 
      background: #f1f5f9; 
      padding: 10px; 
      text-align: left; 
      font-weight: 600;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #475569;
      border-bottom: 2px solid #e2e8f0;
    }
    td { 
      padding: 8px 10px; 
      border-bottom: 1px solid #f1f5f9;
    }
    tr:hover { background: #f8fafc; }
    .text-right { text-align: right; }
    .footer {
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #e2e8f0;
      text-align: center;
      font-size: 10px;
      color: #9ca3af;
    }
    .badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 12px;
      font-size: 10px;
      font-weight: 600;
    }
    .badge-buy { background: #d1fae5; color: #065f46; }
    .badge-sell { background: #fee2e2; color: #991b1b; }
    .badge-reward { background: #dbeafe; color: #1e40af; }
    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>${title}</h1>
    <p class="subtitle">Generated on ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} · ${period}</p>
  </div>

  <div class="summary-grid">
    <div class="summary-card">
      <div class="label">Total Value</div>
      <div class="value">$${stats.totalValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
    </div>
    <div class="summary-card">
      <div class="label">Total Invested</div>
      <div class="value">$${stats.totalInvested.toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
    </div>
    <div class="summary-card">
      <div class="label">All-Time Return</div>
      <div class="value ${stats.totalPnL >= 0 ? 'positive' : 'negative'}">
        ${stats.totalPnL >= 0 ? '+' : ''}$${stats.totalPnL.toLocaleString('en-US', { minimumFractionDigits: 2 })}
        (${stats.totalReturnPercent >= 0 ? '+' : ''}${stats.totalReturnPercent.toFixed(2)}%)
      </div>
    </div>
    <div class="summary-card">
      <div class="label">Assets</div>
      <div class="value">${stats.assetCount}</div>
    </div>
  </div>

  ${includeHoldings ? `
  <h2>Holdings</h2>
  <table>
    <thead>
      <tr>
        <th>Asset</th>
        <th class="text-right">Quantity</th>
        <th class="text-right">Avg Cost</th>
        <th class="text-right">Current Price</th>
        <th class="text-right">Value</th>
        <th class="text-right">P&L</th>
        <th class="text-right">Allocation</th>
      </tr>
    </thead>
    <tbody>
      ${holdings.filter(h => h.quantity > 0).map(h => `
        <tr>
          <td><strong>${h.ticker}</strong><br><span style="color:#6b7280;font-size:11px">${h.assetName}</span></td>
          <td class="text-right">${h.quantity.toLocaleString('en-US', { maximumFractionDigits: 6 })}</td>
          <td class="text-right">$${h.averageCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}</td>
          <td class="text-right">$${h.currentPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}</td>
          <td class="text-right">$${h.currentValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
          <td class="text-right ${h.totalPnL >= 0 ? 'positive' : 'negative'}">
            ${h.totalPnL >= 0 ? '+' : ''}$${h.totalPnL.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </td>
          <td class="text-right">${h.allocationPercent.toFixed(1)}%</td>
        </tr>
      `).join('')}
    </tbody>
  </table>
  ` : ''}

  ${includeTransactions ? `
  <h2>Recent Transactions</h2>
  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>Asset</th>
        <th>Type</th>
        <th class="text-right">Quantity</th>
        <th class="text-right">Price</th>
        <th class="text-right">Total</th>
      </tr>
    </thead>
    <tbody>
      ${transactions.slice().reverse().slice(0, 50).map(tx => {
        const badgeClass = tx.type === 'buy' || tx.type === 'staking_reward' ? 'badge-buy' : 
                          tx.type === 'sell' ? 'badge-sell' : 'badge-reward';
        return `
        <tr>
          <td>${tx.date.toLocaleDateString()}</td>
          <td>${tx.ticker}</td>
          <td><span class="badge ${badgeClass}">${tx.type.replace(/_/g, ' ')}</span></td>
          <td class="text-right">${tx.quantity.toLocaleString('en-US', { maximumFractionDigits: 6 })}</td>
          <td class="text-right">${tx.priceUsd ? '$' + tx.priceUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 }) : '--'}</td>
          <td class="text-right">${tx.totalUsd ? '$' + tx.totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2 }) : '--'}</td>
        </tr>
        `;
      }).join('')}
    </tbody>
  </table>
  ` : ''}

  <div class="footer">
    <p><strong>Portfolio Lens</strong> — Crypto Intelligence Dashboard</p>
    <p>This report is for informational and educational purposes only and does not provide financial, tax, or investment advice.</p>
    <p>Generated ${new Date().toISOString()}</p>
  </div>

  <script>
    // Auto-print on load (user can cancel and use browser print dialog)
    window.onload = function() {
      setTimeout(function() {
        window.print();
      }, 500);
    };
  </script>
</body>
</html>
  `;

  // Open in new window for print-to-PDF
  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.write(reportHTML);
    printWindow.document.close();
  }
}
