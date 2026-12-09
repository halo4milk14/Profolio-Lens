// One-off reconciliation: net quantities per ticker from the seed CSV
// vs quantities observed in the Crypto.com app video frames.
import { readFileSync } from 'node:fs';

const lines = readFileSync(new URL('../public/profiles/beta-transactions.csv', import.meta.url), 'utf8')
  .trim().split(/\r?\n/).slice(1);

const plus = new Set(['buy', 'deposit', 'transfer_in', 'swap_in', 'staking_reward', 'mining_reward', 'airdrop']);
const minus = new Set(['sell', 'withdrawal', 'transfer_out', 'swap_out', 'unstake']);

const net = {};
const otherByTicker = {};
let parsed = 0;

for (const line of lines) {
  // 7 fields: date,ticker,type,quantity,price,total,notes(naive split OK: notes is last, may contain commas but parseFloat guards)
  const firstComma = line.indexOf(',');
  const lastComma = line.lastIndexOf(',');
  const head = line.slice(0, lastComma).split(',');
  if (head.length < 6) continue;
  const [date, ticker, type, qtyStr] = head;
  const q = parseFloat(qtyStr);
  if (isNaN(q)) continue;
  parsed++;
  if (plus.has(type)) net[ticker] = (net[ticker] || 0) + q;
  else if (minus.has(type)) net[ticker] = (net[ticker] || 0) - q;
  else if (type === 'stake' || type === 'fee') net[ticker] = (net[ticker] || 0) - q;
  else if (type === 'other') otherByTicker[ticker] = (otherByTicker[ticker] || 0) + q;
}

const cdc = {
  ETH: 1.103, ADA: 5000.83, CRO: 15549.64, VET: 100058.06, AVAX: 65.0817,
  BTC: 0.00631252, AIOZ: 5000.08, AXS: 450.34, ONDO: 1000.06, TAO: 1.4992,
  SUPER: 2000, ZRX: 2757.34, SUI: 300.42, RENDER: 150, PENGU: 50000.8,
  AKT: 400, POL: 2511.55, ILV: 75.0573, IMX: 2000, DOT: 250.32,
  GALA: 100000, EGLD: 50.8555,
};

console.log('parsed rows:', parsed);
console.log('ticker  appNet(+/-)       otherIncluded   CDC            drift(appNet+other-CDC)');
for (const [t, c] of Object.entries(cdc)) {
  const n = net[t] || 0, o = otherByTicker[t] || 0;
  console.log(
    t.padEnd(8),
    n.toFixed(6).padStart(16),
    o.toFixed(6).padStart(14),
    String(c).padStart(15),
    (n + o - c).toFixed(6).padStart(16),
  );
}
console.log('\nUSDC appNet:', (net['USDC'] || 0).toFixed(2), ' other:', (otherByTicker['USDC'] || 0).toFixed(2));
console.log('BTC  appNet:', (net['BTC'] || 0).toFixed(8), ' other:', (otherByTicker['BTC'] || 0).toFixed(8));
console.log('\nother-type quantities by ticker:', JSON.stringify(otherByTicker, null, 1));
