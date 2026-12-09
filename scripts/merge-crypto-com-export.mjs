// Merge a raw Crypto.com CSV export into the app's normalized seed CSV
// (public/profiles/beta-transactions.csv: date,ticker,type,quantity,price,total,notes).
//
// Conversion follows src/utils/csvParser.ts → parseRawCryptoComCSV exactly
// (same type map, same branches, same math), with one deliberate addition
// that matches how the existing seed was built: USD 'other' rows (derivatives
// funding, margin ops) are excluded as noise.
//
// Idempotent: rows already present in the seed (same date|ticker|type|qty|total)
// are skipped, so re-running never double-imports.
//
// Usage:
//   node scripts/merge-crypto-com-export.mjs <raw-export.csv> [seed.csv]

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

const rawPath = process.argv[2];
const seedPath = process.argv[3] ?? resolve(repoRoot, 'public/profiles/beta-transactions.csv');
if (!rawPath) {
  console.error('Usage: node scripts/merge-crypto-com-export.mjs <raw-export.csv> [seed.csv]');
  process.exit(1);
}

// ── CRYPTO_COM_TYPE_MAP (verbatim from src/utils/csvParser.ts) ──
const CRYPTO_COM_TYPE_MAP = {
  crypto_purchase: 'buy',
  viban_purchase: 'buy',
  van_purchase: 'buy',
  trading_crypto_purchase_apple_pay: 'buy',
  trading_crypto_purchase_paypal: 'buy',
  trading_crypto_purchase_credit_card_exchange_account: 'buy',
  crypto_viban_exchange: 'sell',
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
  crypto_to_van_sell_order: 'sell',
};

// ── Minimal quote-aware CSV parsing ──
function parseCSV(text) {
  const rows = [];
  let field = '', row = [], inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function parseNumber(value) {
  if (!value) return null;
  const num = parseFloat(String(value).replace(/[$,\s]/g, ''));
  return isNaN(num) ? null : num;
}

// ── Convert one raw row → seed-format record (mirrors parseRawCryptoComCSV) ──
function convertRow(row) {
  const get = h => row[h] ?? '';
  const rawType = get('Transaction Kind');
  const normalizedType = rawType.toLowerCase().trim().replace(/[\s._-]+/g, '_');
  const type = CRYPTO_COM_TYPE_MAP[normalizedType] || 'other';
  if (type === 'ignore') return { skip: 'ignored kind' };

  const desc = get('Transaction Description');
  const currency = get('Currency').toUpperCase().trim();
  const toCurrency = get('To Currency').toUpperCase().trim();
  const amount = parseNumber(get('Amount'));
  const toAmount = parseNumber(get('To Amount'));
  const nativeUsd = parseNumber(get('Native Amount (in USD)'));

  let ticker = currency;
  let quantity = amount !== null ? Math.abs(amount) : null;
  const total = nativeUsd !== null ? Math.abs(nativeUsd) : null;

  if ((rawType === 'viban_purchase' || rawType === 'van_purchase') && toCurrency && toAmount && toAmount > 0) {
    ticker = toCurrency;
    quantity = toAmount;
  } else if (
    (currency === 'USD' || currency === 'USDC' || currency === 'USDT') &&
    rawType !== 'crypto_exchange' && toCurrency && toAmount && toAmount > 0
  ) {
    ticker = toCurrency;
    quantity = toAmount;
  }

  if (ticker === 'USD' && type === 'buy') return { skip: 'fiat buy' };
  // Seed-builder convention: USD 'other' rows are derivatives/margin noise.
  if (ticker === 'USD' && type === 'other') return { skip: 'usd noise' };
  if (!ticker || quantity === null || quantity === 0) return { skip: 'missing data' };

  const price = quantity > 0 && total !== null ? total / quantity : null;
  const out = [{
    date: get('Timestamp (UTC)').trim(),
    ticker, type, quantity, price, total,
    notes: `${desc} [${rawType}]`,
  }];

  // Paired swap_in for crypto_exchange
  if (rawType.toLowerCase().trim() === 'crypto_exchange' && toCurrency && toAmount && toAmount > 0) {
    out.push({
      date: get('Timestamp (UTC)').trim(),
      ticker: toCurrency, type: 'swap_in', quantity: toAmount,
      price: total && toAmount > 0 ? total / toAmount : null,
      total,
      notes: `${desc} → received ${toAmount} ${toCurrency} [${rawType}]`,
    });
  }
  return { rows: out };
}

// ── Seed format: date,ticker,type,quantity,price,total,notes ──
function parseSeed(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  const header = lines[0];
  const rows = lines.slice(1).map(line => {
    const [date, ticker, type, quantity, price, total, ...notesParts] = parseCSV(line)[0];
    return { date, ticker, type, quantity: parseFloat(quantity), price: parseFloat(price), total: parseFloat(total), notes: notesParts.join(',') };
  });
  return { header, rows };
}

const dupKey = r => `${r.date}|${r.ticker}|${r.type}|${r.quantity.toFixed(8)}|${(r.total ?? 0).toFixed(2)}`;

function toCsvField(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// ── Main ──
const rawRows = parseCSV(readFileSync(rawPath, 'utf8'));
const rawHeader = rawRows[0].map(h => h.trim());
const rawData = rawRows.slice(1).map(r => Object.fromEntries(rawHeader.map((h, i) => [h, r[i] ?? ''])));

const seed = parseSeed(readFileSync(seedPath, 'utf8'));
const existing = new Set(seed.rows.map(dupKey));
const existingNear = new Map(seed.rows.map(r => [`${r.date}|${r.ticker}|${r.type}`, r]));

const stats = { converted: 0, added: 0, dupe: 0, skipped: {}, nearDupes: [] };

for (const row of rawData) {
  const result = convertRow(row);
  if (!result.rows) {
    stats.skipped[result.skip] = (stats.skipped[result.skip] || 0) + 1;
    continue;
  }
  for (const rec of result.rows) {
    stats.converted++;
    const key = dupKey(rec);
    if (existing.has(key)) { stats.dupe++; continue; }
    // Near-dupe warning: same date+ticker+type already in seed but amounts differ
    const nearKey = `${rec.date}|${rec.ticker}|${rec.type}`;
    if (existingNear.has(nearKey)) {
      const old = existingNear.get(nearKey);
      if (Math.abs(old.quantity - rec.quantity) / Math.max(old.quantity, 1e-12) < 0.01 &&
          Math.abs((old.total ?? 0) - (rec.total ?? 0)) / Math.max(old.total ?? 0, 1e-12) < 0.01) {
        stats.nearDupes.push({ existing: old, incoming: rec });
        continue;
      }
    }
    seed.rows.push(rec);
    existing.add(key);
    stats.added++;
  }
}

seed.rows.sort((a, b) => a.date.localeCompare(b.date));

const out = [seed.header, ...seed.rows.map(r =>
  [r.date, r.ticker, r.type, toCsvField(r.quantity), toCsvField(r.price), toCsvField(r.total), `"${r.notes.replace(/"/g, '""')}"`].join(',')
)].join('\n') + '\n';

writeFileSync(seedPath, out, 'utf8');

console.log(`Raw rows:            ${rawData.length}`);
console.log(`Converted:           ${stats.converted}`);
console.log(`Added to seed:       ${stats.added}`);
console.log(`Skipped (dupes):     ${stats.dupe}`);
console.log(`Skipped (filtered):  ${JSON.stringify(stats.skipped)}`);
console.log(`Near-dupe warnings:  ${stats.nearDupes.length}`);
for (const n of stats.nearDupes.slice(0, 10)) {
  console.log(`  ~ ${n.incoming.date} ${n.incoming.ticker} ${n.incoming.type}: seed qty ${n.existing.quantity} total ${n.existing.total} vs new qty ${n.incoming.quantity} total ${n.incoming.total}`);
}
console.log(`Seed total rows now: ${seed.rows.length}`);
console.log(`Last row:            ${seed.rows[seed.rows.length - 1].date} ${seed.rows[seed.rows.length - 1].ticker} ${seed.rows[seed.rows.length - 1].type}`);
