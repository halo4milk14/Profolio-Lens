import { readFileSync } from 'node:fs';
const rows = readFileSync(new URL('../public/profiles/beta-transactions.csv', import.meta.url), 'utf8')
  .trim().split(/\r?\n/).slice(1);

const byMonth = new Map();
for (const l of rows) {
  if (!l.startsWith('2023-') && !l.startsWith('2024-01') && !l.startsWith('2024-02')) continue;
  const parts = l.split(',');
  const ticker = parts[1], type = parts[2];
  if (ticker !== 'CRO' || type !== 'staking_reward') continue;
  const m = l.slice(0, 7);
  byMonth.set(m, (byMonth.get(m) || 0) + 1);
}
console.log('CRO staking_reward rows by month (2023-01 .. 2024-02):');
for (let m = 1; m <= 12; m++) {
  const key = `2023-${String(m).padStart(2, '0')}`;
  console.log(key, byMonth.get(key) || 0);
}
console.log('2024-01', byMonth.get('2024-01') || 0);
console.log('2024-02', byMonth.get('2024-02') || 0);
