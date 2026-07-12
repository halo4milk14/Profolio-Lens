// CoinGecko API - free tier (no key needed for basic usage)
// For production, you should use a backend proxy to avoid CORS and protect API keys
const COINGECKO_API = 'https://api.coingecko.com/api/v3';

// Rate limiting helper
let lastRequestTime = 0;
const MIN_REQUEST_INTERVAL = 1200; // 1.2 seconds between requests (free tier limit)

async function rateLimit() {
  const now = Date.now();
  const elapsed = now - lastRequestTime;
  if (elapsed < MIN_REQUEST_INTERVAL) {
    await new Promise(r => setTimeout(r, MIN_REQUEST_INTERVAL - elapsed));
  }
  lastRequestTime = Date.now();
}

// Map common tickers to CoinGecko IDs
const TICKER_TO_ID: Record<string, string> = {
  'BTC': 'bitcoin',
  'ETH': 'ethereum',
  'USDC': 'usd-coin',
  'USDT': 'tether',
  'CRO': 'crypto-com-chain',
  'DOT': 'polkadot',
  'NEAR': 'near',
  'EGLD': 'multiversx-egld',
  'AVAX': 'avalanche-2',
  'ADA': 'cardano',
  'SOL': 'solana',
  'LINK': 'chainlink',
  'SUI': 'sui',
  'RENDER': 'render-token',
  'TAO': 'bittensor',
  'POL': 'polygon-ecosystem-token',
  'MATIC': 'polygon-ecosystem-token',
  'AKT': 'akash-network',
  'PENGU': 'pudgy-penguins',
  'SUPER': 'superfarm',
  'AIOZ': 'aioz-network',
  'ILV': 'illuvium',
  'VET': 'vechain',
  'FLOKI': 'floki',
  'GALA': 'gala',
  'AXS': 'axie-infinity',
  'HBAR': 'hedera-hashgraph',
  'ONE': 'harmony',
  'IMX': 'immutable-x',
  'ONDO': 'ondo-finance',
  'SHIB': 'shiba-inu',
  'CTSI': 'cartesi',
  'ZRX': '0x',
  'ALGO': 'algorand',
  'PYR': 'vulcan-forged',
  'SAND': 'the-sandbox',
  'CHILLGUY': 'just-a-chill-guy',
  'LUNA': 'terra-luna',
  'LUNC': 'terra-luna',
  'BBAI': 'bigbear-ai',
  'MSTR': 'microstrategy',
  'XRP': 'ripple',
  'DOGE': 'dogecoin',
  'UNI': 'uniswap',
  'AAVE': 'aave',
  'COMP': 'compound-governance-token',
  'MKR': 'maker',
  'SNX': 'havven',
  'YFI': 'yearn-finance',
  'CRV': 'curve-dao-token',
  '1INCH': '1inch',
  'LDO': 'lido-dao',
  'OP': 'optimism',
  'ARB': 'arbitrum',
  'APT': 'aptos',
  'INJ': 'injective-protocol',
  'SEI': 'sei-network',
  'STRK': 'starknet',
  'CELO': 'celo',
  'MINA': 'mina-protocol',
  'FLOW': 'flow',
  'ICP': 'internet-computer',
  'FIL': 'filecoin',
  'THETA': 'theta-token',
  'BAT': 'basic-attention-token',
  'ENJ': 'enjincoin',
  'MANA': 'decentraland',
  'AUDIO': 'audius',
  'GRT': 'the-graph',
  'LRC': 'loopring',
  'KSM': 'kusama',
  'ATOM': 'cosmos',
  'OSMO': 'osmosis',
  'JUNO': 'juno-network',
  'SCRT': 'secret',
  'DASH': 'dash',
  'XMR': 'monero',
  'ZEC': 'zcash',
  'ETC': 'ethereum-classic',
  'BCH': 'bitcoin-cash',
  'BSV': 'bitcoin-cash-sv',
  'LTC': 'litecoin',
  'XLM': 'stellar',
  'XEM': 'nem',
  'XTZ': 'tezos',
  'EOS': 'eos',
  'TRX': 'tron',
  'NEO': 'neo',
  'ONT': 'ontology',
  'VTHO': 'vethor-token',
  'WAVES': 'waves',
  'KAVA': 'kava',
  'RUNE': 'thorchain',
  'BAND': 'band-protocol',
  'KNC': 'kyber-network-crystal',
  'BAL': 'balancer',
  'UMA': 'uma',
  'REN': 'republic-protocol',
  'OCEAN': 'ocean-protocol',
  'RLC': 'iexec-rlc',
  'STORJ': 'storj',
  'ANT': 'aragon',
  'BNT': 'bancor',
  'MLN': 'melon',
  'NMR': 'numeraire',
  'REP': 'augur',
  'GNO': 'gnosis',
  'KEEP': 'keep-network',
  'NU': 'nucypher',
  'BADGER': 'badger-dao',
  'FARM': 'harvest-finance',
  'PICKLE': 'pickle-finance',
  'CREAM': 'cream-2',
  'SUSHI': 'sushi',
  'SPELL': 'spell-token',
  'MIM': 'magic-internet-money',
  'FRAX': 'frax',
  'FEI': 'fei-usd',
  'TUSD': 'true-usd',
  'BUSD': 'binance-usd',
  'DAI': 'dai',
  'USDD': 'usdd',
  'GUSD': 'gemini-dollar',
  'PAX': 'paxos-standard',
  'HUSD': 'husd',
  'RSR': 'reserve-rights-token',
  'AMPL': 'ampleforth',
  'UST': 'terrausd',
  'EURS': 'stasis-eurs',
};

export async function getCurrentPrices(tickers: string[]): Promise<Record<string, number>> {
  const prices: Record<string, number> = {};
  
  const ids = tickers
    .map(t => TICKER_TO_ID[t.toUpperCase()])
    .filter(Boolean);
  
  if (ids.length === 0) return prices;
  
  try {
    await rateLimit();
    const response = await fetch(
      `${COINGECKO_API}/simple/price?ids=${ids.join(',')}&vs_currencies=usd`
    );
    
    if (!response.ok) {
      console.warn('CoinGecko API error:', response.status);
      return prices;
    }
    
    const data = await response.json();
    
    for (const [ticker, id] of Object.entries(TICKER_TO_ID)) {
      if (data[id]?.usd) {
        prices[ticker] = data[id].usd;
      }
    }
  } catch (error) {
    console.warn('Failed to fetch prices:', error);
  }
  
  return prices;
}

export async function getHistoricalPrice(ticker: string, date: Date): Promise<number | null> {
  const id = TICKER_TO_ID[ticker.toUpperCase()];
  if (!id) return null;
  
  const dateStr = date.toISOString().split('T')[0];
  
  try {
    await rateLimit();
    const response = await fetch(
      `${COINGECKO_API}/coins/${id}/history?date=${dateStr}&localization=false`
    );
    
    if (!response.ok) return null;
    
    const data = await response.json();
    return data.market_data?.current_price?.usd || null;
  } catch {
    return null;
  }
}

export async function getMarketData(ticker: string): Promise<{
  price: number;
  change24h: number;
  marketCap: number;
  volume24h: number;
} | null> {
  const id = TICKER_TO_ID[ticker.toUpperCase()];
  if (!id) return null;
  
  try {
    await rateLimit();
    const response = await fetch(
      `${COINGECKO_API}/coins/${id}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false`
    );
    
    if (!response.ok) return null;
    
    const data = await response.json();
    const md = data.market_data;
    
    return {
      price: md.current_price.usd,
      change24h: md.price_change_percentage_24h,
      marketCap: md.market_cap.usd,
      volume24h: md.total_volume.usd,
    };
  } catch {
    return null;
  }
}

// Generate mock prices for demo/testing when API is unavailable
export function generateMockPrices(tickers: string[]): Record<string, number> {
  const mockPrices: Record<string, number> = {
    'BTC': 67500,
    'ETH': 3520,
    'USDC': 1.0,
    'USDT': 1.0,
    'CRO': 0.059,
    'DOT': 0.89,
    'NEAR': 2.08,
    'EGLD': 2.88,
    'AVAX': 7.0,
    'ADA': 0.185,
    'SOL': 145,
    'LINK': 13.5,
    'SUI': 0.85,
    'RENDER': 1.62,
    'TAO': 216,
    'POL': 0.075,
    'AKT': 0.63,
    'PENGU': 0.0068,
    'SUPER': 0.089,
    'AIOZ': 0.054,
    'ILV': 3.27,
    'VET': 0.005,
    'FLOKI': 0.0000236,
    'GALA': 0.0023,
    'AXS': 1.02,
    'HBAR': 0.06,
    'IMX': 0.145,
    'ONDO': 0.40,
    'SHIB': 0.000015,
    'CTSI': 0.024,
    'ZRX': 0.089,
    'ALGO': 0.089,
    'PYR': 2.5,
    'SAND': 0.25,
    'CHILLGUY': 0.0116,
  };
  
  const result: Record<string, number> = {};
  for (const ticker of tickers) {
    const upper = ticker.toUpperCase();
    if (mockPrices[upper]) {
      result[upper] = mockPrices[upper];
    } else {
      // Generate a random price between $0.01 and $10 for unknown tokens
      result[upper] = parseFloat((Math.random() * 10 + 0.01).toFixed(4));
    }
  }
  
  return result;
}

// Smart price fetching with fallback
export async function refreshPrices(tickers: string[], useMock = false): Promise<Record<string, number>> {
  if (useMock) {
    return generateMockPrices(tickers);
  }
  
  const prices = await getCurrentPrices(tickers);
  
  // Fill in missing prices with mock data
  const mockPrices = generateMockPrices(tickers);
  for (const ticker of tickers) {
    const upper = ticker.toUpperCase();
    if (!prices[upper] && mockPrices[upper]) {
      prices[upper] = mockPrices[upper];
    }
  }
  
  return prices;
}
