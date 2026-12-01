// Build the permanent "beta" profile dataset for Portfolio Lens — v3
// Based on compile-merge.cjs v2, updated for the Nov 2026 Crypto.com exports.
//
// Inputs : 3 raw Crypto.com CSVs (copied into ../data/raw/)
//          ../../portfolio_lens_corrections.csv (workspace root)
// Output : ../public/profiles/beta-transactions.csv  (app-format seed)
//
// v3 changes vs v2:
//  - New raw inputs: full history through 2026-11-30 (2,897 rows, verified
//    zero overlap, zero exact duplicates, zero parse errors).
//  - New mappings for kinds appearing in the 2026 export:
//      derivatives funding debit/credit  -> fee / other (USD cents; pure-USD
//                                         rows are omitted from seed, logged)
//      derivatives perp position open  -> other (ETH-USD-PERP, not a holding)
//      limit_order fund_unlock         -> swap_out + paired swap_in
//                                         (FLAGGED in notes: 2 rows, verify
//                                         against the single limit_order
//                                         exchange row for double-count)
//      equity market buy/sell          -> buy / sell (stock tickers S_MSTR.O,
//                                         S_BBAI.K — app treats as assets)
//      equity limit_order user_order   -> ignore (order placement, not fill)
//      equity limit_order execution    -> sell (the actual fill)
//      equity cash transfers           -> ignore (net-zero wallet shuffles)
//  - Pure-USD rows of type buy/fee/other are omitted (funding costs, cents).

const fs = require('fs');
const path = require('path');
const Papa = require(path.join(__dirname, '..', 'node_modules', 'papaparse'));

const RAW_DIR = path.join(__dirname, '..', 'data', 'raw');
const RAW_FILES = [
  'crypto_transactions_record_20261130_122718.csv', // 2021-02 -> 2022-12
  'crypto_transactions_record_20261130_122829.csv', // 2023-01 -> 2025-12
  'crypto_transactions_record_20261130_122924.csv', // 2026-01 -> 2026-11
];
const CORR = path.join(__dirname, '..', '..', 'portfolio_lens_corrections.csv');
const OUT = path.join(__dirname, '..', 'public', 'profiles', 'beta-transactions.csv');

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
  // v3 additions
  trading_derivatives_funding_fcm_account_margin_debit: 'fee',
  trading_derivatives_funding_fcm_account_margin_credit: 'other',
  trading_derivatives_open_fcm_account_position_credit: 'other',
  trading_limit_order_crypto_wallet_fund_unlock: 'swap_out', // special-cased below
  trading_equity_market_order_buy_equity_wallet: 'buy',
  trading_equity_market_order_sell_equity_wallet: 'sell',
  trading_equity_limit_order_execution_order_sell_equity_wallet: 'sell',
  trading_equity_limit_order_user_order_sell_equity_wallet: 'ignore',
  trading_equity_transfer_cash_account_equity_wallet: 'ignore',
  trading_equity_transfer_cash_account_equity_wallet_credit: 'ignore',
  trading_equity_transfer_equity_wallet_cash_account: 'ignore',
  trading_equity_transfer_equity_wallet_cash_account_debit: 'ignore',
};

const num = (v) => {
  if (!v) return null;
  const n = parseFloat(String(v).replace(/[$,\s]/g, ''));
  return isNaN(n) ? null : n;
};

// ── 1. Raw Crypto.com → app format ──
const raw = [];
let ignored = 0, skipped = 0, omittedUsd = [];
let rawRowCount = 0;

for (const file of RAW_FILES) {
  const fp = path.join(RAW_DIR, file);
  const parsed = Papa.parse(fs.readFileSync(fp, 'utf8'), { header: true, skipEmptyLines: true });
  rawRowCount += parsed.data.length;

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

    if (!date || !ticker || !quantity) { skipped++; continue; }

    // v3: omit pure-USD buy/fee/other rows (funding costs, cents)
    if (ticker === 'USD' && (type === 'buy' || type === 'fee' || type === 'other')) {
      omittedUsd.push(`${date} | ${rawType} | ${desc} | $${total ?? '?'}`);
      continue;
    }

    const price = quantity > 0 && total !== null ? total / quantity : '';
    const isUnlock = norm === 'trading_limit_order_crypto_wallet_fund_unlock';
    const flag = isUnlock ? ' [fund_unlock - verify vs limit_order exchange row]' : '';
    raw.push({ date, ticker, type, quantity, price, total: total ?? '', notes: `${desc} [${rawType}]${flag}`, src: 'raw' });

    if ((rawType === 'crypto_exchange' || isUnlock) && toCurrency && toAmount > 0) {
      const toPrice = total && toAmount > 0 ? total / toAmount : '';
      raw.push({ date, ticker: toCurrency, type: 'swap_in', quantity: toAmount,
        price: toPrice, total: total ?? '', notes: `${desc} → received ${toAmount} ${toCurrency} [${rawType}]${flag}`, src: 'raw' });
    }
  }
}

// ── 2. Corrections (same policy as v2: raw export is authoritative) ──
const keptAdds = [], dropped = [];
if (fs.existsSync(CORR)) {
  const corrLines = fs.readFileSync(CORR, 'utf8').split(/\r?\n/).filter(l => l.trim() && !l.trim().startsWith('#'));
  const corrParsed = Papa.parse(corrLines.join('\n'), { header: true, skipEmptyLines: true });
  const adds = [];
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
    if (notes.includes('Override')) continue; // overrides stayed separate in v2
    adds.push({ date: d.replace(' ', 'T') + 'Z', ticker, type, quantity, price: price ?? '', total: total ?? '', notes: `[correction] ${notes}`, src: 'corr' });
  }
  const seenC = new Set();
  const corrDeduped = [];
  for (const a of adds) {
    const k = `${a.date.slice(0,10)}|${a.ticker}|${a.type}|${a.quantity}|${a.price}`;
    if (seenC.has(k)) continue;
    seenC.add(k); corrDeduped.push(a);
  }
  const rawByDayTicker = {};
  for (const r of raw) {
    const k = `${r.date.slice(0,10)}|${r.ticker}`;
    (rawByDayTicker[k] = rawByDayTicker[k] || []).push(r);
  }
  for (const a of corrDeduped) {
    const cands = rawByDayTicker[`${a.date.slice(0,10)}|${a.ticker}`] || [];
    const match = cands.find(r => {
      if (r.quantity === a.quantity) return true;
      const diff = Math.abs(r.quantity - a.quantity) / Math.max(r.quantity, a.quantity);
      return diff <= 0.02;
    });
    if (match) dropped.push(a); else keptAdds.push(a);
  }
}

// ── 3. Merge + sort ──
const merged = [...raw, ...keptAdds].sort((a, b) => a.date.localeCompare(b.date));

// ── 4. Write seed ──
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const fmt = (r) => [r.date.replace('T', ' ').replace('Z', ''), r.ticker, r.type, r.quantity, r.price, r.total, `"${r.notes.replace(/"/g, '""')}"`].join(',');
const header = 'date,ticker,type,quantity,price,total,notes';
fs.writeFileSync(OUT, '﻿' + header + '\n' + merged.map(fmt).join('\n') + '\n', 'utf8');

// ── 5. Report ──
const byType = {};
for (const r of merged) byType[r.type] = (byType[r.type] || 0) + 1;
console.log('RAW rows=' + rawRowCount, '-> converted=' + raw.length, '| ignored(net-zero)=' + ignored, '| skipped(malformed)=' + skipped);
console.log('OMITTED pure-USD buy/fee/other rows=' + omittedUsd.length + ':');
omittedUsd.forEach(l => console.log('  -', l));
console.log('CORRECTIONS: kept=' + keptAdds.length, 'dropped(already in export)=' + dropped.length);
keptAdds.forEach(a => console.log('  +', a.date.slice(0,10), a.ticker, a.quantity, '@', a.price));
console.log('\nSEED rows=' + merged.length, 'range:', merged[0].date, '->', merged[merged.length-1].date);
console.log('by type:', JSON.stringify(byType));
console.log('buy cost basis total ($):', merged.filter(r => r.type==='buy').reduce((s,r)=>s+(Number(r.total)||0),0).toFixed(2));
const unlockWarn = merged.filter(r => r.notes.includes('fund_unlock'));
console.log('\nFLAGGED fund_unlock rows (verify for double-count):', unlockWarn.length);
unlockWarn.forEach(r => console.log('  !', r.date, r.ticker, r.type, r.quantity));
const stockRows = merged.filter(r => r.ticker.startsWith('S_'));
console.log('STOCK rows:', stockRows.length);
stockRows.forEach(r => console.log('  $', r.date.slice(0,10), r.ticker, r.type, r.quantity, '@', r.price));
console.log('\nWrote:', OUT);
