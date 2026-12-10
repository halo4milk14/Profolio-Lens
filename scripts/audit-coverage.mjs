// Coverage audit: date range, monthly activity, and gaps in the beta seed.
import { readFileSync } from 'node:fs';

const lines = readFileSync(new URL('../public/profiles/beta-transactions.csv', import.meta.url), 'utf8')
  .trim().split(/\r?\n/).slice(1);

const dates = [];
for (const line of lines) {
  const comma = line.indexOf(',');
  const d = line.slice(0, comma).trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(d)) dates.push(d);
}
dates.sort();

console.log(`rows: ${dates.length}`);
console.log(`first: ${dates[0]}`);
console.log(`last:  ${dates[dates.length - 1]}`);
console.log(`span:  ${Math.round((new Date(dates[dates.length-1]) - new Date(dates[0])) / 86400000)} days`);

// monthly histogram
const months = new Map();
for (const d of dates) {
  const m = d.slice(0, 7);
  months.set(m, (months.get(m) || 0) + 1);
}
console.log('\n=== monthly counts ===');
const allMonths = [];
let cursor = dates[0].slice(0, 7);
const endMonth = dates[dates.length - 1].slice(0, 7);
while (cursor <= endMonth) {
  allMonths.push(cursor);
  const [y, m] = cursor.split('-').map(Number);
  cursor = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
}
for (const m of allMonths) {
  const c = months.get(m) || 0;
  const bar = c === 0 ? '  <-- ZERO' : '  ' + '#'.repeat(Math.min(40, Math.ceil(c / 25)));
  console.log(`${m}  ${String(c).padStart(5)}${c === 0 ? '  <-- ZERO' : ''}`);
}

// gaps between consecutive transactions > 21 days
console.log('\n=== gaps > 21 days between consecutive transactions ===');
let prev = new Date(dates[0]);
for (let i = 1; i < dates.length; i++) {
  const cur = new Date(dates[i]);
  const gapDays = (cur - prev) / 86400000;
  if (gapDays > 21) {
    console.log(`${prev.toISOString().slice(0, 10)} -> ${cur.toISOString().slice(0, 10)}  (${Math.round(gapDays)} days)`);
  }
  prev = cur;
}
