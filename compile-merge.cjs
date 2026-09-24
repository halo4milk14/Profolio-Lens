// Compile & merge Portfolio Lens data — v2
// Fixes vs v1:
//  - No loose dedupe within raw (same-day/same-amount rows are legit separate
//    transactions; raw file has zero exact duplicate lines — verified).
//  - Correction self-dedupe includes price (same qty same day at different
//    prices = distinct purchases).
//  - Correction adds that collide with a raw row (same day + ticker + exact
//    quantity, any type) are DROPPED — raw export is authoritative. The old
//    corrections file wrongly claimed 2021 entries were missing; the merged
//    export actually contains most of them.
//  - Section 3 (Oct 2025 overrides) stays in a separate file by design.

const fs = require('fs');
const path = require('path');
const Papa = require(path.join(__dirname, 'node_modules', 'papaparse'));

const WS = path.dirname(__dirname);
const RAW = path.join(WS, 'crypto_transactions_all3.csv');
const CORR = path.join(WS, 'portfolio_lens_corrections.csv');
const OUT_MAIN = path.join(WS, 'portfolio_lens_FINAL_merged.csv');
const OUT_OVRD = path.join(WS, 'portfolio_lens_FINAL_overrides_oct2025.csv');

const MAP = {
  crypto_purchase: 'buy',
  viban_purchase: 'buy',
  van_purchase: 'buy',
  trading_crypto_purchase_apple_pay: 'buy',
  trading_crypto_purchase_paypal: 'buy',
  trading_crypto_purchase_credit_card_exchange_account: 'buy',
  crypto_viban_exchange: 'sell',
  crypto_to_van_sell_order: 'sell',
  crypto_exchange: 'swap_out',
  crypto_earn_interest_paid: 'staking_reward',
  finance_dpos_compound_interest_crypto_wallet: 'staking_reward',
  finance_dpos_non_compound_interest_crypto_wallet: 'staking_reward',
  reward_loyalty_program_trading_rebate_crypto_wallet: 'staking_reward',
  crypto_withdrawal: 'withdrawal',
  crypto_deposit: 'deposit',
  crypto_earn_program_created: 'ignore',
  crypto_earn_program_withdrawn: 'ignore',
  finance_dpos_staking_crypto_wallet: 'ignore',
  finance_dpos_unstaking_crypto_wallet: 'ignore',
  viban_deposit_precredit: 'ignore',
  viban_deposit_precredit_repayment: 'ignore',
  dust_conversion_debited: 'swap_out',
  dust_conversion_credited: 'swap_in',
  crypto_wallet_swap_debited: 'swap_out',
  crypto_wallet_swap_credited: 'swap_in',
  referral_bonus: 'airdrop',
  campaign_reward: 'airdrop',
  exchange_to_crypto_transfer: 'transfer_in',
  trading_limit_order_crypto_wallet_fund_lock: 'ignore',
  trading_limit_order_crypto_wallet_exchange: 'swap_out',
};

const num = (v) => {
  if (!v) return null;
  const n = parseFloat(String(v).replace(/[$,\s]/g, ''));
  return isNaN(n) ? null : n;
};

// ── 1. Raw Crypto.com → app format ──
const parsed = Papa.parse(fs.readFileSync(RAW, 'utf8'), { header: true, skipEmptyLines: true });
const raw = [];
let ignored = 0, skipped = 0;

for (const row of parsed.data) {
  const rawType = (row['Transaction Kind'] || '').trim();
  const norm = rawType.toLowerCase().replace(/[\s._-]+/g, '_');
  const type = MAP[norm] || 'other';
  if (type === 'ignore') { ignored++; continue; }

  const date = (row['Timestamp (UTC)'] || '').trim();
  const desc = row['Transaction Description'] || '';
  let ticker = (row['Currency'] || '').toUpperCase().trim();
  let quantity = num(row['Amount']);
  quantity = quantity !== null ? Math.abs(quantity) : null;
  let total = num(row['Native Amount (in USD)']);
  total = total !== null ? Math.abs(total) : null;
  const toCurrency = (row['To Currency'] || '').toUpperCase().trim();
  const toAmount = num(row['To Amount']);

  if ((rawType === 'viban_purchase' || rawType === 'van_purchase') && toCurrency && toAmount > 0) {
    ticker = toCurrency; quantity = toAmount;
  } else if ((ticker === 'USD' || ticker === 'USDC' || ticker === 'USDT') &&
             rawType !== 'crypto_exchange' && toCurrency && toAmount > 0) {
    ticker = toCurrency; quantity = toAmount;
  }

  if (ticker === 'USD' && type === 'buy') { skipped++; continue; }
  if (!date || !ticker || !quantity) { skipped++; continue; }

  const price = quantity > 0 && total !== null ? total / quantity : '';
  raw.push({ date, ticker, type, quantity, price, total: total ?? '', notes: `${desc} [${rawType}]`, src: 'raw' });

  if (rawType === 'crypto_exchange' && toCurrency && toAmount > 0) {
    const toPrice = total && toAmount > 0 ? total / toAmount : '';
    raw.push({ date, ticker: toCurrency, type: 'swap_in', quantity: toAmount,
      price: toPrice, total: total ?? '', notes: `${desc} → received ${toAmount} ${toCurrency} [${rawType}]`, src: 'raw' });
  }
}

// ── 2. Corrections ──
const corrLines = fs.readFileSync(CORR, 'utf8').split(/\r?\n/).filter(l => l.trim() && !l.trim().startsWith('#'));
const corrParsed = Papa.parse(corrLines.join('\n'), { header: true, skipEmptyLines: true });
const adds = [], overrides = [];

for (const row of corrParsed.data) {
  const d = (row['Date (UTC-4:00)'] || '').trim();
  if (!d) continue;
  const ticker = (row['Token'] || '').toUpperCase().trim();
  const rawType = (row['Type'] || '').trim();
  const type = rawType === 'transferIn' ? 'transfer_in' : rawType.toLowerCase();
  const quantity = num(row['Amount']);
  const price = num(row['Price (USD)']);
  const total = num(row['Total value (USD)']);
  const notes = row['Notes'] || '';
  const entry = { date: d.replace(' ', 'T') + 'Z', ticker, type, quantity, price: price ?? '', total: total ?? '', notes: `[correction] ${notes}`, src: 'corr' };
  if (notes.includes('Override')) overrides.push(entry);
  else adds.push(entry);
}

// dedupe corrections only on full identity (date+ticker+type+qty+price)
const seenC = new Set();
const corrDeduped = [];
for (const a of adds) {
  const k = `${a.date.slice(0,10)}|${a.ticker}|${a.type}|${a.quantity}|${a.price}`;
  if (seenC.has(k)) continue;
  seenC.add(k); corrDeduped.push(a);
}

// ── 3. Drop correction adds that already exist in raw ──
// Exact rule: same day + ticker + exact quantity.
// Fuzzy rule: same day + ticker + quantity within 2% — the old tracker had
// rounding drift (e.g. CTSI 217.72 vs exchange 217.32). Matched pairs also
// have near-identical USD totals, confirming they're the same event.
const rawByDayTicker = {};
for (const r of raw) {
  const k = `${r.date.slice(0,10)}|${r.ticker}`;
  (rawByDayTicker[k] = rawByDayTicker[k] || []).push(r);
}
const keptAdds = [], dropped = [];
for (const a of corrDeduped) {
  const cands = rawByDayTicker[`${a.date.slice(0,10)}|${a.ticker}`] || [];
  const match = cands.find(r => {
    if (r.quantity === a.quantity) return true;
    const diff = Math.abs(r.quantity - a.quantity) / Math.max(r.quantity, a.quantity);
    return diff <= 0.02;
  });
  if (match) dropped.push({ a, match, fuzzy: match.quantity !== a.quantity });
  else keptAdds.push(a);
}

// ── 4. Merge + sort ──
const merged = [...raw, ...keptAdds].sort((a, b) => a.date.localeCompare(b.date));

// ── 5. Write ──
const fmt = (r) => [r.date.replace('T', ' ').replace('Z', ''), r.ticker, r.type, r.quantity, r.price, r.total, `"${r.notes.replace(/"/g, '""')}"`].join(',');
const header = 'date,ticker,type,quantity,price,total,notes';
fs.writeFileSync(OUT_MAIN, '\ufeff' + header + '\n' + merged.map(fmt).join('\n') + '\n', 'utf8');
fs.writeFileSync(OUT_OVRD, '\ufeff' + header + '\n' + overrides.map(fmt).join('\n') + '\n', 'utf8');

// ── 6. Report ──
console.log('RAW: rows=' + parsed.data.length, 'ignored=' + ignored, 'skipped=' + skipped, 'converted=' + raw.length);
console.log('CORRECTIONS: adds(raw file)=' + adds.length, 'after self-dedupe=' + corrDeduped.length, 'kept=' + keptAdds.length, 'dropped(already in export)=' + dropped.length, 'overrides(separate)=' + overrides.length);
console.log('\nKept adds:');
keptAdds.forEach(a => console.log('  +', a.date.slice(0,10), a.ticker, a.quantity, '@', a.price));
console.log('\nDropped (already present in exchange export):');
dropped.forEach(d => console.log('  -', d.a.date.slice(0,10), d.a.ticker, d.a.quantity, '@', d.a.price,
  d.fuzzy ? `(fuzzy: raw has ${d.match.quantity} [${d.match.notes}])` : '(exact)', d.a.notes));
const byType = {};
for (const r of merged) byType[r.type] = (byType[r.type] || 0) + 1;
console.log('\nMERGED rows=' + merged.length, 'range:', merged[0].date, '->', merged[merged.length - 1].date);
console.log('by type:', JSON.stringify(byType));
console.log('buy cost basis total ($):', merged.filter(r => r.type === 'buy').reduce((s, r) => s + (Number(r.total) || 0), 0).toFixed(2));
