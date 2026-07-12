import React, { useState, useMemo } from 'react';
import {
  ArrowUpDown, Search, Trash2, Edit2, Plus, X, Check,
  AlertTriangle, ChevronLeft, ChevronRight
} from 'lucide-react';
import { format } from 'date-fns';
import type { Transaction } from '../types';

interface Props {
  transactions: Transaction[];
  onUpdate: (id: string, updates: Partial<Transaction>) => void;
  onDelete: (id: string) => void;
  onAdd: (tx: Transaction) => void;
}

type SortKey = 'date' | 'ticker' | 'type' | 'quantity' | 'priceUsd' | 'totalUsd' | 'confidence';

const TYPE_OPTIONS = [
  'buy', 'sell', 'swap_out', 'swap_in', 'deposit', 'withdrawal',
  'transfer_in', 'transfer_out', 'staking_reward', 'mining_reward',
  'airdrop', 'fee', 'other', 'ignore'
];

const CONFIDENCE_COLORS = {
  high: 'badge-success',
  medium: 'badge-warning',
  low: 'badge-danger',
};

export default function TransactionsTable({ transactions, onUpdate, onDelete, onAdd }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [filterText, setFilterText] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterConfidence, setFilterConfidence] = useState('');
  const [showWarnings, setShowWarnings] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Transaction>>({});
  const [showAdd, setShowAdd] = useState(false);
  const [newTx, setNewTx] = useState<Partial<Transaction>>({
    type: 'buy',
    confidence: 'high',
    warnings: [],
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const filtered = useMemo(() => {
    let result = [...transactions];

    if (filterText) {
      const lower = filterText.toLowerCase();
      result = result.filter(t =>
        t.ticker.toLowerCase().includes(lower) ||
        t.assetName.toLowerCase().includes(lower) ||
        t.notes.toLowerCase().includes(lower) ||
        t.source.toLowerCase().includes(lower) ||
        t.txHash.toLowerCase().includes(lower)
      );
    }

    if (filterType) {
      result = result.filter(t => t.type === filterType);
    }

    if (filterConfidence) {
      result = result.filter(t => t.confidence === filterConfidence);
    }

    if (showWarnings) {
      result = result.filter(t => t.warnings.length > 0);
    }

    result.sort((a, b) => {
      const valA = a[sortKey];
      const valB = b[sortKey];
      if (valA instanceof Date && valB instanceof Date) {
        return sortDir === 'asc' ? valA.getTime() - valB.getTime() : valB.getTime() - valA.getTime();
      }
      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortDir === 'asc' ? valA - valB : valB - valA;
      }
      return sortDir === 'asc'
        ? String(valA).localeCompare(String(valB))
        : String(valB).localeCompare(String(valA));
    });

    return result;
  }, [transactions, sortKey, sortDir, filterText, filterType, filterConfidence, showWarnings]);

  const totalPages = Math.ceil(filtered.length / pageSize);
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const startEdit = (tx: Transaction) => {
    setEditingId(tx.id);
    setEditForm({ ...tx });
  };

  const saveEdit = () => {
    if (editingId && editForm) {
      onUpdate(editingId, editForm);
      setEditingId(null);
      setEditForm({});
    }
  };

  const addNewTx = () => {
    if (!newTx.ticker || !newTx.date || !newTx.quantity) return;
    const tx: Transaction = {
      id: `manual_${Date.now()}`,
      date: newTx.date instanceof Date ? newTx.date : new Date(newTx.date as string),
      assetName: newTx.assetName || newTx.ticker || '',
      ticker: (newTx.ticker || '').toUpperCase(),
      type: (newTx.type as any) || 'buy',
      quantity: Number(newTx.quantity) || 0,
      priceUsd: newTx.priceUsd != null ? Number(newTx.priceUsd) : null,
      totalUsd: newTx.totalUsd != null ? Number(newTx.totalUsd) : null,
      feeAmount: Number(newTx.feeAmount) || 0,
      feeCurrency: newTx.feeCurrency || 'USD',
      source: newTx.source || 'Manual',
      txHash: '',
      notes: newTx.notes || '',
      confidence: 'high',
      warnings: [],
      rawCsvRow: {},
    };
    onAdd(tx);
    setShowAdd(false);
    setNewTx({ type: 'buy', confidence: 'high', warnings: [] });
  };

  const SortIcon = ({ column }: { column: SortKey }) => {
    if (sortKey !== column) return <ArrowUpDown className="w-3 h-3 text-lens-muted inline ml-1" />;
    return sortDir === 'asc'
      ? <span className="text-lens-accent ml-1">↑</span>
      : <span className="text-lens-accent ml-1">↓</span>;
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Filters */}
      <div className="glass-card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-lens-muted" />
            <input
              type="text"
              placeholder="Search transactions..."
              value={filterText}
              onChange={(e) => { setFilterText(e.target.value); setPage(1); }}
              className="input-field pl-10"
            />
          </div>

          <select
            value={filterType}
            onChange={(e) => { setFilterType(e.target.value); setPage(1); }}
            className="input-field w-40"
          >
            <option value="">All Types</option>
            {TYPE_OPTIONS.map(t => <option key={t} value={t}>{t}</option>)}
          </select>

          <select
            value={filterConfidence}
            onChange={(e) => { setFilterConfidence(e.target.value); setPage(1); }}
            className="input-field w-40"
          >
            <option value="">All Confidence</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <button
            onClick={() => setShowWarnings(!showWarnings)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              showWarnings
                ? 'bg-lens-warning/10 text-lens-warning border border-lens-warning/30'
                : 'bg-lens-bg border border-lens-border text-lens-text-secondary hover:text-lens-text'
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
            Warnings Only
          </button>

          <button
            onClick={() => setShowAdd(true)}
            className="btn-primary flex items-center gap-2 ml-auto"
          >
            <Plus className="w-4 h-4" />
            Add Transaction
          </button>
        </div>

        <div className="mt-3 text-sm text-lens-muted">
          Showing {filtered.length.toLocaleString()} of {transactions.length.toLocaleString()} transactions
          {filterText || filterType || filterConfidence || showWarnings ? ' (filtered)' : ''}
        </div>
      </div>

      {/* Add Transaction Modal */}
      {showAdd && (
        <div className="glass-card p-6 animate-slide-up">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-white">Add Transaction</h3>
            <button onClick={() => setShowAdd(false)} className="text-lens-muted hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <input
              type="date"
              placeholder="Date"
              onChange={(e) => setNewTx({ ...newTx, date: new Date(e.target.value) })}
              className="input-field"
            />
            <input
              type="text"
              placeholder="Ticker (e.g. BTC)"
              onChange={(e) => setNewTx({ ...newTx, ticker: e.target.value.toUpperCase() })}
              className="input-field"
            />
            <input
              type="text"
              placeholder="Asset Name"
              onChange={(e) => setNewTx({ ...newTx, assetName: e.target.value })}
              className="input-field"
            />
            <select
              onChange={(e) => setNewTx({ ...newTx, type: e.target.value as any })}
              className="input-field"
            >
              {TYPE_OPTIONS.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <input
              type="number"
              step="any"
              placeholder="Quantity"
              onChange={(e) => setNewTx({ ...newTx, quantity: parseFloat(e.target.value) })}
              className="input-field"
            />
            <input
              type="number"
              step="any"
              placeholder="Price USD"
              onChange={(e) => setNewTx({ ...newTx, priceUsd: parseFloat(e.target.value) || null })}
              className="input-field"
            />
            <input
              type="number"
              step="any"
              placeholder="Total USD"
              onChange={(e) => setNewTx({ ...newTx, totalUsd: parseFloat(e.target.value) || null })}
              className="input-field"
            />
            <input
              type="number"
              step="any"
              placeholder="Fee"
              onChange={(e) => setNewTx({ ...newTx, feeAmount: parseFloat(e.target.value) || 0 })}
              className="input-field"
            />
          </div>
          <div className="mt-4 flex justify-end gap-3">
            <button onClick={() => setShowAdd(false)} className="btn-secondary">Cancel</button>
            <button onClick={addNewTx} className="btn-primary">Add Transaction</button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-lens-border bg-lens-bg/50">
                <th className="table-header cursor-pointer" onClick={() => handleSort('date')}>
                  Date <SortIcon column="date" />
                </th>
                <th className="table-header cursor-pointer" onClick={() => handleSort('ticker')}>
                  Asset <SortIcon column="ticker" />
                </th>
                <th className="table-header cursor-pointer" onClick={() => handleSort('type')}>
                  Type <SortIcon column="type" />
                </th>
                <th className="table-header text-right cursor-pointer" onClick={() => handleSort('quantity')}>
                  Quantity <SortIcon column="quantity" />
                </th>
                <th className="table-header text-right cursor-pointer" onClick={() => handleSort('priceUsd')}>
                  Price <SortIcon column="priceUsd" />
                </th>
                <th className="table-header text-right cursor-pointer" onClick={() => handleSort('totalUsd')}>
                  Total <SortIcon column="totalUsd" />
                </th>
                <th className="table-header text-right">Fee</th>
                <th className="table-header cursor-pointer" onClick={() => handleSort('confidence')}>
                  Confidence <SortIcon column="confidence" />
                </th>
                <th className="table-header">Notes</th>
                <th className="table-header text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginated.map(tx => (
                <tr key={tx.id} className="border-b border-lens-border/50 hover:bg-lens-bg/30 transition-colors">
                  {editingId === tx.id ? (
                    <>
                      <td className="table-cell">
                        <input
                          type="date"
                          value={format(editForm.date || new Date(), 'yyyy-MM-dd')}
                          onChange={(e) => setEditForm({ ...editForm, date: new Date(e.target.value) })}
                          className="input-field text-sm py-1 px-2"
                        />
                      </td>
                      <td className="table-cell">
                        <input
                          type="text"
                          value={editForm.ticker || ''}
                          onChange={(e) => setEditForm({ ...editForm, ticker: e.target.value.toUpperCase() })}
                          className="input-field text-sm py-1 px-2"
                        />
                      </td>
                      <td className="table-cell">
                        <select
                          value={editForm.type || ''}
                          onChange={(e) => setEditForm({ ...editForm, type: e.target.value as any })}
                          className="input-field text-sm py-1 px-2"
                        >
                          {TYPE_OPTIONS.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                      </td>
                      <td className="table-cell text-right">
                        <input
                          type="number"
                          step="any"
                          value={editForm.quantity || ''}
                          onChange={(e) => setEditForm({ ...editForm, quantity: parseFloat(e.target.value) })}
                          className="input-field text-sm py-1 px-2 text-right"
                        />
                      </td>
                      <td className="table-cell text-right">
                        <input
                          type="number"
                          step="any"
                          value={editForm.priceUsd || ''}
                          onChange={(e) => setEditForm({ ...editForm, priceUsd: parseFloat(e.target.value) || null })}
                          className="input-field text-sm py-1 px-2 text-right"
                        />
                      </td>
                      <td className="table-cell text-right">
                        <input
                          type="number"
                          step="any"
                          value={editForm.totalUsd || ''}
                          onChange={(e) => setEditForm({ ...editForm, totalUsd: parseFloat(e.target.value) || null })}
                          className="input-field text-sm py-1 px-2 text-right"
                        />
                      </td>
                      <td className="table-cell text-right">
                        <input
                          type="number"
                          step="any"
                          value={editForm.feeAmount || ''}
                          onChange={(e) => setEditForm({ ...editForm, feeAmount: parseFloat(e.target.value) || 0 })}
                          className="input-field text-sm py-1 px-2 text-right"
                        />
                      </td>
                      <td className="table-cell">
                        <span className={`badge ${CONFIDENCE_COLORS[tx.confidence]}`}>{tx.confidence}</span>
                      </td>
                      <td className="table-cell">
                        <input
                          type="text"
                          value={editForm.notes || ''}
                          onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                          className="input-field text-sm py-1 px-2"
                        />
                      </td>
                      <td className="table-cell text-right">
                        <button onClick={saveEdit} className="text-lens-success hover:text-lens-accent mr-2">
                          <Check className="w-4 h-4" />
                        </button>
                        <button onClick={() => setEditingId(null)} className="text-lens-muted hover:text-lens-danger">
                          <X className="w-4 h-4" />
                        </button>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="table-cell text-lens-text-secondary">
                        {format(tx.date, 'MMM d, yyyy HH:mm')}
                      </td>
                      <td className="table-cell">
                        <div>
                          <p className="font-medium text-white">{tx.ticker}</p>
                          <p className="text-xs text-lens-muted">{tx.assetName}</p>
                        </div>
                      </td>
                      <td className="table-cell">
                        <span className={`badge ${getTypeBadgeClass(tx.type)}`}>
                          {tx.type.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="table-cell text-right">
                        {tx.quantity.toLocaleString('en-US', { maximumFractionDigits: 8 })}
                      </td>
                      <td className="table-cell text-right text-lens-text-secondary">
                        {tx.priceUsd ? `$${tx.priceUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 8 })}` : '--'}
                      </td>
                      <td className="table-cell text-right">
                        {tx.totalUsd ? `$${tx.totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '--'}
                      </td>
                      <td className="table-cell text-right text-lens-muted">
                        {tx.feeAmount > 0 ? `$${tx.feeAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '--'}
                      </td>
                      <td className="table-cell">
                        <span className={`badge ${CONFIDENCE_COLORS[tx.confidence]}`}>{tx.confidence}</span>
                      </td>
                      <td className="table-cell">
                        <div className="max-w-[200px] truncate text-lens-text-secondary" title={tx.notes}>
                          {tx.notes}
                        </div>
                        {tx.warnings.length > 0 && (
                          <div className="flex items-center gap-1 mt-1 text-lens-warning text-xs">
                            <AlertTriangle className="w-3 h-3" />
                            {tx.warnings.length} warning{tx.warnings.length > 1 ? 's' : ''}
                          </div>
                        )}
                      </td>
                      <td className="table-cell text-right">
                        <button onClick={() => startEdit(tx)} className="text-lens-muted hover:text-lens-accent mr-2">
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button onClick={() => onDelete(tx.id)} className="text-lens-muted hover:text-lens-danger">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between p-4 border-t border-lens-border">
          <div className="flex items-center gap-3">
            <select
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
              className="input-field w-24 py-2 px-3 text-sm"
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value={250}>250</option>
            </select>
            <span className="text-sm text-lens-muted">per page</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className="p-2 rounded-lg border border-lens-border text-lens-text-secondary disabled:opacity-40 hover:border-lens-accent/50"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm text-lens-muted px-2">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
              className="p-2 rounded-lg border border-lens-border text-lens-text-secondary disabled:opacity-40 hover:border-lens-accent/50"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function getTypeBadgeClass(type: string): string {
  const map: Record<string, string> = {
    buy: 'badge-success',
    sell: 'badge-danger',
    swap_out: 'badge-warning',
    swap_in: 'badge-warning',
    deposit: 'badge-info',
    withdrawal: 'badge-danger',
    transfer_in: 'badge-info',
    transfer_out: 'badge-danger',
    staking_reward: 'badge-success',
    mining_reward: 'badge-success',
    airdrop: 'badge-success',
    fee: 'badge-danger',
    other: 'badge-warning',
    ignore: 'badge-warning',
  };
  return map[type] || 'badge-warning';
}
