import Papa from 'papaparse';
import type { Transaction, TransactionType, ColumnMapping } from '../types';
import { parseISO, isValid } from 'date-fns';

const COMMON_COLUMN_NAMES: Record<string, string[]> = {
  date: ['date', 'time', 'timestamp', 'datetime', 'created_at', 'transaction_time', 'utc_time'],
  assetName: ['asset', 'coin', 'currency', 'symbol', 'token', 'asset_name', 'coin_name'],
  ticker: ['ticker', 'coin', 'currency', 'symbol', 'token', 'asset_symbol'],
  type: ['type', 'side', 'transaction_type', 'tx_type', 'kind', 'action', 'transaction_kind'],
  quantity: ['amount', 'quantity', 'qty', 'volume', 'size', 'coin_amount', 'native_amount'],
  price: ['price', 'rate', 'unit_price', 'price_usd', 'price_per_coin', 'avg_price'],
  total: ['total', 'total_value', 'total_usd', 'value', 'amount_usd', 'usd_value', 'fiat_value'],
  fee: ['fee', 'fees', 'transaction_fee', 'network_fee', 'trading_fee'],
  feeCurrency: ['fee_currency', 'fee_coin', 'fee_symbol'],
  source: ['source', 'exchange', 'platform', 'wallet', 'from'],
  txHash: ['tx_hash', 'transaction_hash', 'hash', 'tx_id', 'transaction_id', 'txid'],
  notes: ['notes', 'description', 'memo', 'comment', 'note'],
};

const TYPE_MAPPINGS: Record<string, TransactionType> = {
  // Buys
  'buy': 'buy',
  'purchase': 'buy',
  'bought': 'buy',
  'viban_purchase': 'buy',
  'crypto_purchase': 'buy',
  'deposit_precredit': 'buy',
  'acquire': 'buy',
  
  // Sells
  'sell': 'sell',
  'sold': 'sell',
  'sale': 'sell',
  'crypto_viban_exchange': 'sell',
  
  // Swaps
  'swap': 'swap_out',
  'swap_out': 'swap_out',
  'swap_in': 'swap_in',
  'exchange': 'swap_out',
  'trade': 'swap_out',
  'crypto_exchange': 'swap_out',
  
  // Deposits/Transfers in
  'deposit': 'deposit',
  'transfer_in': 'transfer_in',
  'receive': 'transfer_in',
  'crypto_deposit': 'deposit',
  'withdrawal_deposit': 'deposit',
  
  // Withdrawals/Transfers out
  'withdrawal': 'withdrawal',
  'withdraw': 'withdrawal',
  'transfer_out': 'transfer_out',
  'send': 'transfer_out',
  'crypto_withdrawal': 'withdrawal',
  
  // Rewards
  'reward': 'staking_reward',
  'staking_reward': 'staking_reward',
  'interest': 'staking_reward',
  'compound_interest': 'staking_reward',
  'non_compound_interest': 'staking_reward',
  'dpos_compound_interest': 'staking_reward',
  'dpos_non_compound_interest': 'staking_reward',
  'mining': 'mining_reward',
  'airdrop': 'airdrop',
  'referral_bonus': 'airdrop',
  'trading_rebate': 'staking_reward',
  'loyalty_program': 'staking_reward',
  
  // Fees
  'fee': 'fee',
  
  // Ignore
  'precredit': 'ignore',
  'precredit_repayment': 'ignore',
  'viban_deposit_precredit': 'ignore',
  'viban_deposit_precredit_repayment': 'ignore',
  'dust_conversion_credited': 'swap_in',
  'dust_conversion_debited': 'swap_out',
  'crypto_wallet_swap_credited': 'swap_in',
  'crypto_wallet_swap_debited': 'swap_out',
  'dust': 'other',
  
  // Unfilled limit orders — skip (funds locked, not executed)
  'trading_limit_order_crypto_wallet_fund_lock': 'ignore',
  
  // Staking
  'stake': 'stake',
  'unstake': 'unstake',
  'dpos_staking': 'stake',
  'dpos_unstaking': 'unstake',
  'staking': 'stake',
  'finance_dpos_staking_crypto_wallet': 'stake',
  'finance_dpos_unstaking_crypto_wallet': 'unstake',
  'crypto_earn_program_created': 'stake',
  'crypto_earn_program_withdrawn': 'unstake',
};

export function detectColumns(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  
  for (const [field, possibleNames] of Object.entries(COMMON_COLUMN_NAMES)) {
    const header = headers.find(h => 
      possibleNames.some(name => h.toLowerCase().replace(/[_\s-]/g, '') === name.toLowerCase().replace(/[_\s-]/g, ''))
    );
    if (header) {
      mapping[field as keyof ColumnMapping] = header;
    }
  }
  
  return mapping;
}

export function parseDate(value: string): Date | null {
  if (!value) return null;
  
  // Try ISO format first
  let date = parseISO(value);
  if (isValid(date)) return date;
  
  // Try common formats
  const formats = [
    // MM/DD/YYYY HH:MM:SS
    (s: string) => {
      const match = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2}):(\d{2})/);
      if (match) return new Date(+match[3], +match[1] - 1, +match[2], +match[4], +match[5], +match[6]);
      return null;
    },
    // DD/MM/YYYY HH:MM:SS
    (s: string) => {
      const match = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2}):(\d{2})/);
      if (match) return new Date(+match[3], +match[2] - 1, +match[1], +match[4], +match[5], +match[6]);
      return null;
    },
    // YYYY-MM-DD HH:MM:SS
    (s: string) => {
      const match = s.match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2}):(\d{2})/);
      if (match) return new Date(+match[1], +match[2] - 1, +match[3], +match[4], +match[5], +match[6]);
      return null;
    },
    // YYYY-MM-DD
    (s: string) => {
      const match = s.match(/(\d{4})-(\d{2})-(\d{2})/);
      if (match) return new Date(+match[1], +match[2] - 1, +match[3]);
      return null;
    },
  ];
  
  for (const format of formats) {
    const result = format(value);
    if (result && isValid(result)) return result;
  }
  
  // Last resort: native Date parsing
  date = new Date(value);
  if (isValid(date)) return date;
  
  return null;
}

export function normalizeType(rawType: string): TransactionType {
  const normalized = rawType.toLowerCase().trim().replace(/[\s_-]+/g, '_');
  return TYPE_MAPPINGS[normalized] || 'other';
}

export function parseNumber(value: string): number | null {
  if (!value) return null;
  const cleaned = value.replace(/[$,\s]/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
}

// ── Raw Crypto.com CSV Parser ────────────────────────────────────────────
// Handles the native Crypto.com export format directly without requiring
// an external conversion script.
// ──────────────────────────────────────────────────────────────────────────

const CRYPTO_COM_TYPE_MAP: Record<string, TransactionType> = {
  'crypto_purchase': 'buy',
  'viban_purchase': 'buy',
  'van_purchase': 'buy',
  'trading_crypto_purchase_apple_pay': 'buy',
  'trading_crypto_purchase_paypal': 'buy',
  'trading_crypto_purchase_credit_card_exchange_account': 'buy',
  'crypto_viban_exchange': 'sell',
  'crypto_exchange': 'swap_out',
  'crypto_earn_interest_paid': 'staking_reward',
  'finance_dpos_compound_interest_crypto_wallet': 'staking_reward',
  'finance_dpos_non_compound_interest_crypto_wallet': 'staking_reward',
  'reward_loyalty_program_trading_rebate_crypto_wallet': 'staking_reward',
  'crypto_withdrawal': 'withdrawal',
  'crypto_deposit': 'deposit',
  'crypto_earn_program_created': 'ignore',
  'crypto_earn_program_withdrawn': 'ignore',
  'finance_dpos_staking_crypto_wallet': 'ignore',
  'finance_dpos_unstaking_crypto_wallet': 'ignore',
  'viban_deposit_precredit': 'ignore',
  'viban_deposit_precredit_repayment': 'ignore',
  'dust_conversion_debited': 'swap_out',
  'dust_conversion_credited': 'swap_in',
  'crypto_wallet_swap_debited': 'swap_out',
  'crypto_wallet_swap_credited': 'swap_in',
  'referral_bonus': 'airdrop',
  'campaign_reward': 'airdrop',
  'exchange_to_crypto_transfer': 'transfer_in',
  'trading_limit_order_crypto_wallet_fund_lock': 'ignore',
  'trading_limit_order_crypto_wallet_exchange': 'swap_out',
  'crypto_to_van_sell_order': 'sell',
};

export function isRawCryptoComCSV(headers: string[]): boolean {
  const rawHeaders = headers.map(h => h.toLowerCase().trim());
  const required = [
    'timestamp (utc)',
    'transaction kind',
    'currency',
    'amount',
  ];
  return required.every(h => rawHeaders.includes(h));
}

export function parseRawCryptoComCSV(csvText: string): { transactions: Transaction[]; errors: string[] } {
  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
    quoteChar: '"',
  });

  const transactions: Transaction[] = [];
  const errors: string[] = [];

  for (let i = 0; i < parsed.data.length; i++) {
    const row = parsed.data[i];
    const rawType = row['Transaction Kind'] || '';
    const normalizedType = rawType.toLowerCase().trim().replace(/[\s._-]+/g, '_');
    const type = CRYPTO_COM_TYPE_MAP[normalizedType] || 'other';

    if (type === 'ignore') continue;

    const date = parseDate(row['Timestamp (UTC)'] || '');
    const desc = row['Transaction Description'] || '';
    const currency = (row['Currency'] || '').toUpperCase().trim();
    const toCurrency = (row['To Currency'] || '').toUpperCase().trim();
    const amount = parseNumber(row['Amount']);
    const toAmount = parseNumber(row['To Amount']);
    const nativeUsd = parseNumber(row['Native Amount (in USD)']);
    const txHash = row['Transaction Hash'] || '';

    // Determine the REAL asset and quantity
    let ticker = currency;
    let quantity = amount !== null ? Math.abs(amount) : null;
    let total = nativeUsd !== null ? Math.abs(nativeUsd) : null;

    // viban_purchase / van_purchase: Currency=USD, To Currency=actual crypto
    if ((rawType === 'viban_purchase' || rawType === 'van_purchase') && toCurrency && toAmount && toAmount > 0) {
      ticker = toCurrency;
      quantity = toAmount;
    }
    // Regular buys where Currency is USD/USDC/USDT and there's a To Currency
    // ONLY for non-swap transaction types (not crypto_exchange)
    else if ((currency === 'USD' || currency === 'USDC' || currency === 'USDT') &&
             rawType !== 'crypto_exchange' && toCurrency && toAmount && toAmount > 0) {
      ticker = toCurrency;
      quantity = toAmount;
    }

    // Skip pure fiat entries that aren't actual holdings
    if (ticker === 'USD' && type === 'buy') continue;

    if (!date || !ticker || quantity === null || quantity === 0) continue;

    const price = quantity > 0 && total !== null ? total / quantity : null;
    const notes = `${desc} [${rawType}]`;

    const warnings: string[] = [];

    // ── Data Validation ────────────────────────────────────────────
    if (!date) warnings.push('Missing or invalid date');
    if (!ticker) warnings.push('Missing ticker/currency');
    if (quantity === null || quantity === 0) warnings.push('Missing or zero quantity');
    if (total === null || total === 0) warnings.push('Missing or zero total USD value — cost basis may be inaccurate');
    if (price !== null && (price < 0.00000001 || price > 100000000)) warnings.push('Suspicious price — may need review');

    const tx: Transaction = {
      id: `tx_${i}_${Date.now()}`,
      date,
      assetName: ticker,
      ticker,
      type,
      quantity,
      priceUsd: price,
      totalUsd: total,
      feeAmount: 0,
      feeCurrency: '',
      source: 'Crypto.com',
      txHash,
      notes,
      confidence: warnings.length === 0 ? 'high' : warnings.length < 3 ? 'medium' : 'low',
      warnings,
      rawCsvRow: row,
    };

    transactions.push(tx);

    // Paired swap_in for crypto_exchange
    if (rawType.toLowerCase().trim() === 'crypto_exchange' && toCurrency && toAmount && toAmount > 0) {
      const toPrice = total && toAmount > 0 ? total / toAmount : null;
      transactions.push({
        id: `tx_${i}_pair_${Date.now()}`,
        date,
        assetName: toCurrency,
        ticker: toCurrency,
        type: 'swap_in',
        quantity: toAmount,
        priceUsd: toPrice,
        totalUsd: total,
        feeAmount: 0,
        feeCurrency: '',
        source: 'Crypto.com',
        txHash,
        notes: `${desc} → received ${toAmount} ${toCurrency} [${rawType}]`,
        confidence: 'high',
        warnings: [],
        rawCsvRow: row,
      });
    }
  }

  // ── Duplicate Detection ────────────────────────────────────────────
  const seen = new Map<string, number[]>();
  for (let i = 0; i < transactions.length; i++) {
    const tx = transactions[i];
    const key = `${tx.date.toISOString().split('T')[0]}|${tx.type}|${tx.ticker}|${tx.quantity.toFixed(8)}|${(tx.totalUsd || 0).toFixed(2)}`;
    const indices = seen.get(key) || [];
    indices.push(i);
    seen.set(key, indices);
  }
  
  for (const [key, indices] of seen.entries()) {
    if (indices.length > 1) {
      const [date, type, ticker] = key.split('|');
      errors.push(`Found ${indices.length} duplicate-looking ${type} transactions for ${ticker} on ${date}`);
      for (let i = 1; i < indices.length; i++) {
        transactions[indices[i]].warnings.push(`Possible duplicate: ${indices.length} identical transactions found`);
        transactions[indices[i]].confidence = 'low';
      }
    }
  }

  if (parsed.errors.length > 0) {
    errors.push(...parsed.errors.map(e => `Row ${e.row}: ${e.message}`));
  }

  transactions.sort((a, b) => a.date.getTime() - b.date.getTime());
  return { transactions, errors };
}

export function parseCSV(csvText: string, mapping: ColumnMapping): { transactions: Transaction[]; errors: string[] } {
  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
    quoteChar: '"',
  });
  
  const transactions: Transaction[] = [];
  const errors: string[] = [];
  
  for (let i = 0; i < parsed.data.length; i++) {
    const row = parsed.data[i];
    const warnings: string[] = [];
    
    // Parse date
    const dateStr = mapping.date ? row[mapping.date] : '';
    const date = parseDate(dateStr);
    if (!date) {
      warnings.push(`Could not parse date: "${dateStr}"`);
    }
    
    // Parse type
    const rawType = mapping.type ? row[mapping.type] : '';
    const type = normalizeType(rawType);
    
    // Skip ignored transactions
    if (type === 'ignore') continue;
    
    // Parse quantity
    const qtyStr = mapping.quantity ? row[mapping.quantity] : '';
    let quantity = parseNumber(qtyStr) || 0;
    
    // Handle negative quantities for sells/withdrawals
    if (quantity < 0 && (type === 'buy' || type === 'deposit' || type === 'transfer_in')) {
      quantity = Math.abs(quantity);
    }
    
    // Parse price
    const priceStr = mapping.price ? row[mapping.price] : '';
    let price = parseNumber(priceStr);
    
    // Parse total
    const totalStr = mapping.total ? row[mapping.total] : '';
    let total = parseNumber(totalStr);
    
    // If we have total but no price, calculate price
    if (total && !price && quantity > 0) {
      price = Math.abs(total / quantity);
    }
    
    // If we have price and quantity but no total
    if (price && quantity > 0 && !total) {
      total = price * quantity;
    }
    
    // Parse fee
    const feeStr = mapping.fee ? row[mapping.fee] : '';
    const fee = parseNumber(feeStr) || 0;
    
    // Get ticker
    let ticker = mapping.ticker ? row[mapping.ticker] : '';
    if (!ticker && mapping.assetName) {
      ticker = row[mapping.assetName];
    }
    
    // Clean up ticker
    ticker = ticker?.toUpperCase().trim() || 'UNKNOWN';
    
    // Get asset name
    let assetName = mapping.assetName ? row[mapping.assetName] : '';
    if (!assetName) assetName = ticker;
    
    // Detect issues
    if (!date) warnings.push('Missing or invalid date');
    if (!ticker || ticker === 'UNKNOWN') warnings.push('Missing ticker');
    if (quantity === 0) warnings.push('Quantity is zero');
    if (!price && !total) warnings.push('Missing price and total');
    if (type === 'other') warnings.push(`Unknown transaction type: "${rawType}"`);
    
    const tx: Transaction = {
      id: `tx_${i}_${Date.now()}`,
      date: date || new Date(),
      assetName: assetName || ticker,
      ticker,
      type,
      quantity: Math.abs(quantity),
      priceUsd: price,
      totalUsd: total ? Math.abs(total) : null,
      feeAmount: Math.abs(fee),
      feeCurrency: mapping.feeCurrency ? row[mapping.feeCurrency] || '' : '',
      source: mapping.source ? row[mapping.source] || '' : '',
      txHash: mapping.txHash ? row[mapping.txHash] || '' : '',
      notes: mapping.notes ? row[mapping.notes] || '' : rawType,
      confidence: warnings.length === 0 ? 'high' : warnings.length < 3 ? 'medium' : 'low',
      warnings,
      rawCsvRow: row,
    };
    
    transactions.push(tx);
    
    // ── Paired transaction for crypto-to-crypto swaps ──
    // Crypto.com records swaps in a single row (e.g. "ETH > CRO"). We need
    // to generate a matching swap_in so the received coin is added to holdings.
    if (rawType.toLowerCase().trim() === 'crypto_exchange') {
      const toCurrency = row['To Currency'] || row['to_currency'] || row['ToCurrency'] || '';
      const toAmountStr = row['To Amount'] || row['to_amount'] || row['ToAmount'] || '';
      const toAmount = parseNumber(toAmountStr);
      
      if (toCurrency && toAmount && toAmount > 0) {
        const toTicker = toCurrency.toUpperCase().trim();
        // Cost basis: use Native Amount (in USD) from the row if available
        const nativeUsdStr = row['Native Amount (in USD)'] || row['Native Amount'] || '';
        const nativeUsd = parseNumber(nativeUsdStr);
        const toTotal = nativeUsd && nativeUsd > 0 ? Math.abs(nativeUsd) : tx.totalUsd;
        const toPrice = toTotal && toAmount > 0 ? toTotal / toAmount : null;
        
        const pairedTx: Transaction = {
          id: `tx_${i}_pair_${Date.now()}`,
          date: date || new Date(),
          assetName: toTicker,
          ticker: toTicker,
          type: 'swap_in',
          quantity: toAmount,
          priceUsd: toPrice,
          totalUsd: toTotal,
          feeAmount: 0,
          feeCurrency: '',
          source: mapping.source ? row[mapping.source] || '' : '',
          txHash: mapping.txHash ? row[mapping.txHash] || '' : '',
          notes: `${tx.notes} → received ${toAmount} ${toTicker}`,
          confidence: tx.confidence,
          warnings: [],
          rawCsvRow: row,
        };
        transactions.push(pairedTx);
      }
    }
  }
  
  if (parsed.errors.length > 0) {
    errors.push(...parsed.errors.map(e => `Row ${e.row}: ${e.message}`));
  }
  
  // Sort by date
  transactions.sort((a, b) => a.date.getTime() - b.date.getTime());
  
  return { transactions, errors };
}
