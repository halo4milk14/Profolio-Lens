// Scan the 3 new Crypto.com exports: unique kinds, per-file ranges, exact-dup check
const fs = require('fs');
const Papa = require('C:/Users/Seba/.kimi_openclaw/workspace/portfolio-lens/node_modules/papaparse');

const files = [
  ['122718', 'C:/Users/Seba/Downloads/crypto_transactions_record_20261130_122718.csv'],
  ['122829', 'C:/Users/Seba/Downloads/crypto_transactions_record_20261130_122829.csv'],
  ['122924', 'C:/Users/Seba/Downloads/crypto_transactions_record_20261130_122924.csv'],
];

const MAP = {
  crypto_purchase: 'buy', viban_purchase: 'buy', van_purchase: 'buy',
  trading_crypto_purchase_apple_pay: 'buy', trading_crypto_purchase_paypal: 'buy',
  trading_crypto_purchase_credit_card_exchange_account: 'buy',
  crypto_viban_exchange: 'sell', crypto_to_van_sell_order: 'sell',
  crypto_exchange: 'swap_out',
  crypto_earn_interest_paid: 'staking_reward',
  finance_dpos_compound_interest_crypto_wallet: 'staking_reward',
  finance_dpos_non_compound_interest_crypto_wallet: 'staking_reward',
  reward_loyalty_program_trading_rebate_crypto_wallet: 'staking_reward',
  crypto_withdrawal: 'withdrawal', crypto_deposit: 'deposit',
  crypto_earn_program_created: 'ignore', crypto_earn_program_withdrawn: 'ignore',
  finance_dpos_staking_crypto_wallet: 'ignore', finance_dpos_unstaking_crypto_wallet: 'ignore',
  viban_deposit_precredit: 'ignore', viban_deposit_precredit_repayment: 'ignore',
  dust_conversion_debited: 'swap_out', dust_conversion_credited: 'swap_in',
  crypto_wallet_swap_debited: 'swap_out', crypto_wallet_swap_credited: 'swap_in',
  referral_bonus: 'airdrop', campaign_reward: 'airdrop',
  exchange_to_crypto_transfer: 'transfer_in',
  trading_limit_order_crypto_wallet_fund_lock: 'ignore',
  trading_limit_order_crypto_wallet_exchange: 'swap_out',
};

const allLines = new Set();
const kinds = {};
let total = 0, exactDups = 0;

for (const [tag, f] of files) {
  const txt = fs.readFileSync(f, 'utf8');
  const parsed = Papa.parse(txt, { header: true, skipEmptyLines: true });
  const rows = parsed.data;
  let min = null, max = null;
  for (const r of rows) {
    const line = JSON.stringify(r);
    if (allLines.has(line)) exactDups++; else allLines.add(line);
    const k = (r['Transaction Kind'] || '').trim();
    kinds[k] = (kinds[k] || 0) + 1;
    const ts = (r['Timestamp (UTC)'] || '').trim();
    if (ts) { if (!min || ts < min) min = ts; if (!max || ts > max) max = ts; }
  }
  total += rows.length;
  console.log(`${tag}: ${rows.length} rows | ${min} -> ${max} | parseErrors=${parsed.errors.length}`);
}
console.log('TOTAL rows:', total, '| exact duplicate lines across files:', exactDups);
console.log('\nUnique Transaction Kinds and counts:');
for (const [k, c] of Object.entries(kinds).sort((a, b) => b[1] - a[1])) {
  const norm = k.toLowerCase().replace(/[\s._-]+/g, '_');
  const mapped = MAP[norm] || '*** UNMAPPED ***';
  console.log(`  ${String(c).padStart(5)}  ${k}  ->  ${mapped}`);
}
