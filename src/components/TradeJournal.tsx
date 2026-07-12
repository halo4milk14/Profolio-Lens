import React, { useState } from 'react';
import { BookOpen, Tag, MessageSquare, Meh, Zap, AlertCircle, TrendingUp, TrendingDown } from 'lucide-react';
import type { Transaction } from '../types';
import type { TradeTag, JournalEntry } from '../types/index';

interface Props {
  transactions: Transaction[];
  journal: Record<string, JournalEntry>;
  onUpdateJournal: (txId: string, entry: JournalEntry) => void;
}

const ALL_TAGS: TradeTag[] = [
  'FOMO', 'DCA', 'Rebalance', 'Panic Sell', 'Take Profit', 'Stop Loss',
  'Conviction Buy', 'Research', 'News-Driven', 'Technical', 'Fundamental',
  'Experimental', 'Airdrop Farm', 'Staking', 'Arbitrage', 'Other',
];

const MOOD_ICONS = {
  confident: Zap,
  neutral: Meh,
  anxious: AlertCircle,
  excited: TrendingUp,
  regretful: TrendingDown,
};

export default function TradeJournal({ transactions, journal, onUpdateJournal }: Props) {
  const [filterTag, setFilterTag] = useState<TradeTag | ''>('');
  const [editingId, setEditingId] = useState<string | null>(null);

  // Only show buy/sell/swap transactions
  const tradeTxs = transactions.filter(t =>
    t.type === 'buy' || t.type === 'sell' || t.type === 'swap_in' || t.type === 'swap_out'
  );

  const filtered = filterTag
    ? tradeTxs.filter(t => journal[t.id]?.tags?.includes(filterTag))
    : tradeTxs;

  const tagCounts = ALL_TAGS.map(tag => ({
    tag,
    count: tradeTxs.filter(t => journal[t.id]?.tags?.includes(tag)).length,
  })).filter(tc => tc.count > 0).sort((a, b) => b.count - a.count);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-semibold text-white flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-lens-accent" />
          Trade Journal
        </h3>
        <p className="text-sm text-lens-muted">
          {filtered.length} of {tradeTxs.length} trades
        </p>
      </div>

      {/* Tag Cloud */}
      {tagCounts.length > 0 && (
        <div className="glass-card p-4">
          <div className="flex items-center gap-2 mb-3">
            <Tag className="w-4 h-4 text-lens-accent" />
            <span className="text-sm font-medium text-white">Your Tags</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setFilterTag('')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                filterTag === '' ? 'bg-lens-accent text-white' : 'bg-lens-bg text-lens-muted hover:text-white'
              }`}
            >
              All
            </button>
            {tagCounts.map(({ tag, count }) => (
              <button
                key={tag}
                onClick={() => setFilterTag(filterTag === tag ? '' : tag)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                  filterTag === tag ? 'bg-lens-accent text-white' : 'bg-lens-bg text-lens-muted hover:text-white'
                }`}
              >
                {tag} ({count})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Journal Entries */}
      <div className="space-y-3">
        {filtered.slice().reverse().slice(0, 50).map(tx => {
          const entry = journal[tx.id];
          const isEditing = editingId === tx.id;

          return (
            <div key={tx.id} className="glass-card p-4">
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold ${
                    tx.type === 'buy' || tx.type === 'swap_in'
                      ? 'bg-emerald-500/10 text-emerald-400'
                      : 'bg-red-500/10 text-red-400'
                  }`}>
                    {tx.ticker.slice(0, 3)}
                  </div>
                  <div>
                    <p className="font-medium text-white">{tx.ticker} {tx.type.replace('_', ' ')}</p>
                    <p className="text-xs text-lens-muted">
                      {tx.date.toLocaleDateString()} · {tx.quantity.toLocaleString()} @ ${tx.priceUsd?.toFixed(2) || '--'}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={`text-sm font-semibold ${tx.totalUsd && tx.totalUsd >= 0 ? 'text-white' : 'text-lens-muted'}`}>
                    {tx.totalUsd ? `$${tx.totalUsd.toLocaleString()}` : '--'}
                  </p>
                </div>
              </div>

              {isEditing ? (
                <JournalEditForm
                  txId={tx.id}
                  entry={entry}
                  onSave={(e) => { onUpdateJournal(tx.id, e); setEditingId(null); }}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <div
                  className="cursor-pointer group"
                  onClick={() => setEditingId(tx.id)}
                >
                  {entry ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-1">
                        {entry.tags?.map(tag => (
                          <span key={tag} className="px-2 py-0.5 rounded text-xs bg-lens-accent/10 text-lens-accent">
                            {tag}
                          </span>
                        ))}
                        {entry.mood && (
                          <span className="px-2 py-0.5 rounded text-xs bg-lens-bg text-lens-muted flex items-center gap-1">
                            {React.createElement(MOOD_ICONS[entry.mood], { className: 'w-3 h-3' })}
                            {entry.mood}
                          </span>
                        )}
                      </div>
                      {entry.notes && (
                        <p className="text-sm text-lens-text-secondary">{entry.notes}</p>
                      )}
                      {entry.lessonsLearned && (
                        <p className="text-xs text-lens-muted italic">Lesson: {entry.lessonsLearned}</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-lens-muted group-hover:text-lens-text-secondary transition-colors">
                      <MessageSquare className="w-4 h-4 inline mr-1" />
                      Click to add journal entry...
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function JournalEditForm({ txId, entry, onSave, onCancel }: {
  txId: string;
  entry: JournalEntry | undefined;
  onSave: (e: JournalEntry) => void;
  onCancel: () => void;
}) {
  const [tags, setTags] = useState<TradeTag[]>(entry?.tags || []);
  const [notes, setNotes] = useState(entry?.notes || '');
  const [mood, setMood] = useState<JournalEntry['mood']>(entry?.mood || 'neutral');
  const [lessons, setLessons] = useState(entry?.lessonsLearned || '');

  const toggleTag = (tag: TradeTag) => {
    setTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);
  };

  return (
    <div className="space-y-3 mt-3 pt-3 border-t border-lens-border">
      {/* Tags */}
      <div>
        <p className="text-xs text-lens-muted mb-2">Tags</p>
        <div className="flex flex-wrap gap-1">
          {ALL_TAGS.map(tag => (
            <button
              key={tag}
              onClick={() => toggleTag(tag)}
              className={`px-2 py-1 rounded text-xs transition-all ${
                tags.includes(tag)
                  ? 'bg-lens-accent text-white'
                  : 'bg-lens-bg text-lens-muted hover:text-white'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {/* Mood */}
      <div>
        <p className="text-xs text-lens-muted mb-2">Mood</p>
        <div className="flex gap-2">
          {(Object.keys(MOOD_ICONS) as Array<keyof typeof MOOD_ICONS>).filter((m): m is Exclude<typeof m, undefined> => !!m).map(m => (
            <button
              key={m}
              onClick={() => setMood(m)}
              className={`p-2 rounded-lg transition-all ${
                mood === m ? 'bg-lens-accent/20 text-lens-accent' : 'bg-lens-bg text-lens-muted hover:text-white'
              }`}
              title={m}
            >
              {React.createElement(MOOD_ICONS[m], { className: 'w-4 h-4' })}
            </button>
          ))}
        </div>
      </div>

      {/* Notes */}
      <div>
        <p className="text-xs text-lens-muted mb-2">Notes</p>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Why did you make this trade?"
          className="input-field text-sm py-2 px-3 h-20 resize-none"
        />
      </div>

      {/* Lessons */}
      <div>
        <p className="text-xs text-lens-muted mb-2">Lessons Learned</p>
        <input
          type="text"
          value={lessons}
          onChange={(e) => setLessons(e.target.value)}
          placeholder="What would you do differently?"
          className="input-field text-sm py-2 px-3"
        />
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => onSave({ txId, date: new Date(), ticker: '', tags, notes, mood, lessonsLearned: lessons })}
          className="btn-primary text-sm py-2 px-4"
        >
          Save
        </button>
        <button onClick={onCancel} className="btn-secondary text-sm py-2 px-4">Cancel</button>
      </div>
    </div>
  );
}
