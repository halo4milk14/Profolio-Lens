// Preview rows with kinds that are unmapped in the v2 pipeline
const fs = require('fs');
const Papa = require('C:/Users/Seba/.kimi_openclaw/workspace/portfolio-lens/node_modules/papaparse');

const files = [
  'C:/Users/Seba/Downloads/crypto_transactions_record_20261130_122718.csv',
  'C:/Users/Seba/Downloads/crypto_transactions_record_20261130_122829.csv',
  'C:/Users/Seba/Downloads/crypto_transactions_record_20261130_122924.csv',
];
const PATTERNS = ['derivatives', 'equity', 'fund_unlock'];

for (const f of files) {
  const rows = Papa.parse(fs.readFileSync(f, 'utf8'), { header: true, skipEmptyLines: true }).data;
  for (const r of rows) {
    const k = (r['Transaction Kind'] || '').trim();
    if (!PATTERNS.some(p => k.includes(p))) continue;
    console.log([
      r['Timestamp (UTC)'], k, r['Currency'], r['Amount'],
      r['To Currency'], r['To Amount'],
      r['Transaction Description'],
    ].join(' | '));
  }
}
