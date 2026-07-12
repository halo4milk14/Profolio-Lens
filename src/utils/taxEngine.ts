import type { Transaction, Holding } from '../types';
import type { TaxEvent, TaxSummary, IncomeEvent, TaxLossHarvestOpportunity } from '../types/index';

/**
 * Tax Engine: FIFO cost basis, tax event generation, tax-loss harvesting suggestions.
 */

interface TaxLot {
  id: string;
  date: Date;
  quantity: number;
  costBasis: number;
  costPerUnit: number;
  remaining: number;
}

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

export function generateTaxEvents(transactions: Transaction[]): TaxEvent[] {
  const events: TaxEvent[] = [];
  const lotsByTicker: Record<string, TaxLot[]> = {};

  for (const tx of transactions) {
    if (!lotsByTicker[tx.ticker]) lotsByTicker[tx.ticker] = [];
    const lots = lotsByTicker[tx.ticker];
    const price = tx.priceUsd || (tx.totalUsd && tx.quantity > 0 ? tx.totalUsd / tx.quantity : 0);

    switch (tx.type) {
      case 'buy':
      case 'deposit':
      case 'transfer_in':
      case 'airdrop':
      case 'mining_reward':
      case 'staking_reward': {
        const cost = tx.totalUsd || price * tx.quantity;
        if (cost > 0 && tx.quantity > 0) {
          lots.push({
            id: tx.id,
            date: tx.date,
            quantity: tx.quantity,
            costBasis: cost,
            costPerUnit: cost / tx.quantity,
            remaining: tx.quantity,
          });
        }
        break;
      }

      case 'sell':
      case 'swap_out':
      case 'withdrawal':
      case 'transfer_out': {
        let remainingToSell = tx.quantity;
        const proceeds = tx.totalUsd || price * tx.quantity;

        while (remainingToSell > 0.00000001 && lots.length > 0) {
          const lot = lots[0];
          const sellQty = Math.min(remainingToSell, lot.remaining);
          const costOfSold = sellQty * lot.costPerUnit;
          const proceedsOfSold = (sellQty / tx.quantity) * proceeds;
          const gain = proceedsOfSold - costOfSold;

          const daysHeld = tx.date.getTime() - lot.date.getTime();
          const term: 'short' | 'long' = daysHeld >= ONE_YEAR_MS ? 'long' : 'short';

          events.push({
            id: `tax_${tx.id}_${lot.id}`,
            date: tx.date,
            ticker: tx.ticker,
            type: tx.type as any,
            quantity: sellQty,
            proceeds: proceedsOfSold,
            costBasis: costOfSold,
            gain,
            term,
            buyDate: lot.date,
            sellDate: tx.date,
            notes: `${tx.type} ${sellQty.toFixed(6)} ${tx.ticker}`,
          });

          lot.remaining -= sellQty;
          remainingToSell -= sellQty;

          if (lot.remaining <= 0.00000001) {
            lots.shift();
          }
        }
        break;
      }
    }
  }

  return events.sort((a, b) => a.date.getTime() - b.date.getTime());
}

export function generateIncomeEvents(transactions: Transaction[]): IncomeEvent[] {
  return transactions
    .filter(tx => tx.type === 'staking_reward' || tx.type === 'mining_reward' || tx.type === 'airdrop')
    .map(tx => {
      const price = tx.priceUsd || (tx.totalUsd && tx.quantity > 0 ? tx.totalUsd / tx.quantity : 0);
      return {
        id: tx.id,
        date: tx.date,
        ticker: tx.ticker,
        type: tx.type as any,
        quantity: tx.quantity,
        valueUsd: tx.totalUsd || price * tx.quantity || 0,
        notes: tx.notes || tx.type,
      };
    });
}

export function generateTaxSummary(events: TaxEvent[], year?: number): TaxSummary[] {
  const byYear: Record<number, TaxSummary> = {};

  for (const ev of events) {
    const y = ev.date.getFullYear();
    if (!byYear[y]) {
      byYear[y] = {
        year: y,
        shortTermGains: 0,
        shortTermLosses: 0,
        longTermGains: 0,
        longTermLosses: 0,
        netShortTerm: 0,
        netLongTerm: 0,
        totalNet: 0,
        events: [],
        incomeEvents: [],
      };
    }

    byYear[y].events.push(ev);
    if (ev.term === 'short') {
      if (ev.gain >= 0) byYear[y].shortTermGains += ev.gain;
      else byYear[y].shortTermLosses += ev.gain;
    } else {
      if (ev.gain >= 0) byYear[y].longTermGains += ev.gain;
      else byYear[y].longTermLosses += ev.gain;
    }
  }

  for (const summary of Object.values(byYear)) {
    summary.netShortTerm = summary.shortTermGains + summary.shortTermLosses;
    summary.netLongTerm = summary.longTermGains + summary.longTermLosses;
    summary.totalNet = summary.netShortTerm + summary.netLongTerm;
  }

  if (year !== undefined) {
    return byYear[year] ? [byYear[year]] : [];
  }

  return Object.values(byYear).sort((a, b) => a.year - b.year);
}

export function findTaxLossHarvestOpportunities(
  holdings: Holding[],
  transactions: Transaction[]
): TaxLossHarvestOpportunity[] {
  const opportunities: TaxLossHarvestOpportunity[] = [];

  for (const h of holdings) {
    if (h.unrealizedPnL >= 0 || h.quantity <= 0) continue;

    const assetTxs = transactions.filter(t => t.ticker === h.ticker);
    const firstBuy = assetTxs.find(t => t.type === 'buy' || t.type === 'deposit');
    const daysHeld = firstBuy
      ? Math.floor((Date.now() - firstBuy.date.getTime()) / (1000 * 60 * 60 * 24))
      : 0;
    const isLongTerm = daysHeld >= 365;

    opportunities.push({
      ticker: h.ticker,
      assetName: h.assetName,
      quantity: h.quantity,
      currentPrice: h.currentPrice,
      costBasis: h.costBasis,
      unrealizedLoss: h.unrealizedPnL,
      daysHeld,
      isLongTerm,
      suggestion: `Sell ${h.quantity.toFixed(4)} ${h.ticker} for a $${Math.abs(h.unrealizedPnL).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${isLongTerm ? 'long-term' : 'short-term'} loss to offset gains`,
    });
  }

  return opportunities.sort((a, b) => a.unrealizedLoss - b.unrealizedLoss);
}

/**
 * Export as Form 8949 rows.
 */
export function exportForm8949(events: TaxEvent[]): string {
  const headers = ['Description', 'Date Acquired', 'Date Sold', 'Proceeds', 'Cost Basis', 'Gain/Loss', 'Term'];
  const rows = events.map(ev => [
    `${ev.quantity.toFixed(8)} ${ev.ticker}`,
    ev.buyDate.toLocaleDateString('en-US'),
    ev.sellDate.toLocaleDateString('en-US'),
    ev.proceeds.toFixed(2),
    ev.costBasis.toFixed(2),
    ev.gain.toFixed(2),
    ev.term === 'short' ? 'Short-term' : 'Long-term',
  ]);

  return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
}
