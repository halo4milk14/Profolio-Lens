import type { CachedPrice } from '../types/index';

const CACHE_KEY = 'portfolio-lens-historical-prices';

/**
 * LocalStorage-backed cache for historical crypto prices.
 * Stores { ticker + date -> price } to avoid repeated API calls.
 */

export function getPriceCache(): Record<string, CachedPrice> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      // Re-hydrate dates
      for (const key in parsed) {
        if (parsed[key].fetchedAt) {
          // keep as string
        }
      }
      return parsed;
    }
  } catch (e) {
    console.warn('Failed to load price cache:', e);
  }
  return {};
}

export function cachePrice(ticker: string, dateStr: string, price: number, source: CachedPrice['source'] = 'coingecko') {
  const cache = getPriceCache();
  const key = `${ticker.toUpperCase()}_${dateStr}`;
  cache[key] = {
    ticker: ticker.toUpperCase(),
    date: dateStr,
    price,
    source,
    fetchedAt: new Date().toISOString(),
  };
  saveCache(cache);
}

export function cachePrices(prices: CachedPrice[]) {
  const cache = getPriceCache();
  for (const p of prices) {
    const key = `${p.ticker.toUpperCase()}_${p.date}`;
    cache[key] = p;
  }
  saveCache(cache);
}

export function getCachedPrice(ticker: string, dateStr: string): number | null {
  const cache = getPriceCache();
  const key = `${ticker.toUpperCase()}_${dateStr}`;
  const entry = cache[key];
  if (entry && entry.price > 0) {
    return entry.price;
  }
  return null;
}

export function hasCachedPrice(ticker: string, dateStr: string): boolean {
  return getCachedPrice(ticker, dateStr) !== null;
}

function saveCache(cache: Record<string, CachedPrice>) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch (e) {
    // If quota exceeded, clear old entries
    if (e instanceof DOMException && e.name === 'QuotaExceededError') {
      pruneCache(cache);
    }
  }
}

function pruneCache(cache: Record<string, CachedPrice>) {
  // Remove oldest 25% of entries
  const entries = Object.entries(cache);
  entries.sort((a, b) => new Date(a[1].fetchedAt).getTime() - new Date(b[1].fetchedAt).getTime());
  const toRemove = Math.floor(entries.length * 0.25);
  const pruned: Record<string, CachedPrice> = {};
  for (let i = toRemove; i < entries.length; i++) {
    pruned[entries[i][0]] = entries[i][1];
  }
  localStorage.setItem(CACHE_KEY, JSON.stringify(pruned));
}

export function getAllCachedPricesForTicker(ticker: string): CachedPrice[] {
  const cache = getPriceCache();
  return Object.values(cache).filter(p => p.ticker.toUpperCase() === ticker.toUpperCase());
}

export function clearPriceCache() {
  localStorage.removeItem(CACHE_KEY);
}

export function getCacheStats(): { totalEntries: number; tickers: string[]; oldestEntry: string | null } {
  const cache = getPriceCache();
  const entries = Object.values(cache);
  const tickers = [...new Set(entries.map(e => e.ticker))];
  entries.sort((a, b) => new Date(a.fetchedAt).getTime() - new Date(b.fetchedAt).getTime());
  return {
    totalEntries: entries.length,
    tickers,
    oldestEntry: entries[0]?.fetchedAt || null,
  };
}
