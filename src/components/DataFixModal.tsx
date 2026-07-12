import React, { useState } from 'react';
import { X, Plus, AlertTriangle, Database } from 'lucide-react';
import type { Transaction } from '../types';
import { format } from 'date-fns';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (tx: Transaction) => void;
  negativeBalanceAssets: string[];
  currentHoldings: { ticker: string; quantity: number; currentPrice: number }[];
}

export default function DataFixModal({ isOpen, onClose, onAdd, negativeBalanceAssets, currentHoldings }: Props) {
  const [selectedAsset, setSelectedAsset] = useState('');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [notes, setNotes] = useState('');
  const [success, setSuccess] = useState('');

  if (!isOpen) return null;

  const handleSubmit = () => {
    const qty = parseFloat(quantity);
    const pr = parseFloat(price);
    const dt = new Date(date);

    if (!selectedAsset || isNaN(qty) || qty <= 0 || isNaN(pr) || pr <= 0) {
      return;
    }

    const tx: Transaction = {
      id: `manual_${Date.now()}`,
      date: dt,
      assetName: selectedAsset,
      ticker: selectedAsset,
      type: 'deposit',
      quantity: qty,
      priceUsd: pr,
      totalUsd: qty * pr,
      feeAmount: 0,
      feeCurrency: '',
      source: 'Manual (missing deposit)',
      txHash: '',
      notes: notes || 'Added to fix negative balance from external wallet/exchange',
      confidence: 'medium',
      warnings: ['Manually added — verify amount and price'],
      rawCsvRow: {},
    };

    onAdd(tx);
    setSuccess(`Added ${qty} ${selectedAsset} deposit`);
    setSelectedAsset('');
    setQuantity('');
    setPrice('');
    setNotes('');
    setTimeout(() => setSuccess(''), 3000);
  };

  // Find the most negative assets
  const negativeAssets = currentHoldings
    .filter(h => h.quantity < 0)
    .sort((a, b) => a.quantity - b.quantity)
    .map(h => ({
      ticker: h.ticker,
      quantity: Math.abs(h.quantity),
      suggestedPrice: h.currentPrice > 0 ? h.currentPrice : 0,
    }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      
      <div className="relative bg-lens-card border border-lens-border rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-lens-accent" />
              <h2 className="text-xl font-bold text-white">Add Missing Deposit</h2>
            </div>
            <button onClick={onClose} className="text-lens-muted hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>

          <p className="text-sm text-lens-muted mb-4">
            Use this tool to add missing deposits from external wallets, other exchanges, or airdrops that weren't included in your Crypto.com CSV export.
          </p>

          {negativeAssets.length > 0 && (
            <div className="mb-4 p-3 bg-lens-warning/10 border border-lens-warning/30 rounded-lg">
              <p className="text-xs font-medium text-lens-warning mb-2">
                <AlertTriangle className="w-3 h-3 inline mr-1" />
                Assets with negative balances (missing deposits)
              </p>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {negativeAssets.map(a => (
                  <button
                    key={a.ticker}
                    onClick={() => {
                      setSelectedAsset(a.ticker);
                      setQuantity(a.quantity.toFixed(8));
                      if (a.suggestedPrice > 0) setPrice(a.suggestedPrice.toFixed(2));
                    }}
                    className="w-full text-left px-2 py-1 text-xs bg-lens-bg/50 rounded hover:bg-lens-border/50 transition-colors flex justify-between"
                  >
                    <span className="text-white">{a.ticker}</span>
                    <span className="text-lens-warning">-{a.quantity.toFixed(4)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {success && (
            <div className="mb-4 p-3 bg-lens-success/10 border border-lens-success/30 rounded-lg text-sm text-lens-success">
              {success}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-lens-text mb-1">Asset Ticker</label>
              <input
                type="text"
                value={selectedAsset}
                onChange={e => setSelectedAsset(e.target.value.toUpperCase())}
                placeholder="e.g., BTC"
                className="w-full px-3 py-2 bg-lens-bg border border-lens-border rounded-lg text-white placeholder-lens-muted focus:outline-none focus:border-lens-accent"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-lens-text mb-1">Quantity</label>
                <input
                  type="number"
                  value={quantity}
                  onChange={e => setQuantity(e.target.value)}
                  placeholder="0.00"
                  step="any"
                  className="w-full px-3 py-2 bg-lens-bg border border-lens-border rounded-lg text-white placeholder-lens-muted focus:outline-none focus:border-lens-accent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-lens-text mb-1">Price (USD)</label>
                <input
                  type="number"
                  value={price}
                  onChange={e => setPrice(e.target.value)}
                  placeholder="0.00"
                  step="any"
                  className="w-full px-3 py-2 bg-lens-bg border border-lens-border rounded-lg text-white placeholder-lens-muted focus:outline-none focus:border-lens-accent"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-lens-text mb-1">Date</label>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full px-3 py-2 bg-lens-bg border border-lens-border rounded-lg text-white focus:outline-none focus:border-lens-accent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-lens-text mb-1">Notes (optional)</label>
              <input
                type="text"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="e.g., Deposit from Binance, airdrop, etc."
                className="w-full px-3 py-2 bg-lens-bg border border-lens-border rounded-lg text-white placeholder-lens-muted focus:outline-none focus:border-lens-accent"
              />
            </div>
          </div>

          <button
            onClick={handleSubmit}
            disabled={!selectedAsset || !quantity || !price}
            className="w-full mt-6 py-3 px-4 bg-gradient-to-r from-cyan-500 to-purple-600 rounded-lg font-medium text-white hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Missing Deposit
          </button>
        </div>
      </div>
    </div>
  );
}
