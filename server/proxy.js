/**
 * Exchange API Proxy Server
 * 
 * A lightweight Express server that proxies requests to exchange APIs
 * to avoid CORS issues and protect API keys.
 * 
 * Usage:
 *   node server/proxy.js
 * 
 * Endpoints:
 *   GET /api/cryptocom/balance        - Crypto.com balance
 *   GET /api/cryptocom/transactions   - Crypto.com transactions
 *   GET /api/coinbase/accounts        - Coinbase accounts
 *   GET /api/binance/account          - Binance account info
 *   GET /api/coingecko/prices         - CoinGecko price proxy (caches to avoid rate limits)
 */

const express = require('express');
const cors = require('cors');
const axios = require('axios');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3001;

// In-memory cache for CoinGecko to respect rate limits
const priceCache = new Map();
const CACHE_TTL = 60000; // 1 minute

app.use(cors());
app.use(express.json());

// ─── Health Check ───
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── CoinGecko Proxy (with caching) ───
app.get('/api/coingecko/prices', async (req, res) => {
  const { ids, vs_currencies } = req.query;
  const cacheKey = `${ids}_${vs_currencies}`;
  const cached = priceCache.get(cacheKey);
  
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return res.json(cached.data);
  }

  try {
    const response = await axios.get(
      `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=${vs_currencies}`,
      { timeout: 10000 }
    );
    priceCache.set(cacheKey, { data: response.data, timestamp: Date.now() });
    res.json(response.data);
  } catch (error) {
    console.error('CoinGecko proxy error:', error.message);
    res.status(502).json({ error: 'Failed to fetch from CoinGecko', details: error.message });
  }
});

app.get('/api/coingecko/coins/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const response = await axios.get(
      `https://api.coingecko.com/api/v3/coins/${id}?localization=false&tickers=false&market_data=true`,
      { timeout: 10000 }
    );
    res.json(response.data);
  } catch (error) {
    console.error('CoinGecko coin error:', error.message);
    res.status(502).json({ error: 'Failed to fetch coin data', details: error.message });
  }
});

// ─── Crypto.com Exchange API ───
// Requires API_KEY and API_SECRET environment variables
app.get('/api/cryptocom/private/get-account-summary', async (req, res) => {
  const API_KEY = process.env.CRYPTO_COM_API_KEY;
  const API_SECRET = process.env.CRYPTO_COM_API_SECRET;
  
  if (!API_KEY || !API_SECRET) {
    return res.status(400).json({ error: 'CRYPTO_COM_API_KEY and CRYPTO_COM_API_SECRET required' });
  }

  const id = crypto.randomInt(1000000);
  const method = 'private/get-account-summary';
  const nonce = Date.now();
  const params = {};
  const payload = method + id + API_KEY + JSON.stringify(params) + nonce;
  const sig = crypto.createHmac('sha256', API_SECRET).update(payload).digest('hex');

  try {
    const response = await axios.post('https://api.crypto.com/exchange/v1/private/get-account-summary', {
      id,
      method,
      api_key: API_KEY,
      params,
      nonce,
      sig,
    }, { timeout: 15000 });
    res.json(response.data);
  } catch (error) {
    console.error('Crypto.com API error:', error.message);
    res.status(502).json({ error: 'Crypto.com API failed', details: error.message });
  }
});

// ─── Coinbase API (OAuth2) ───
// Requires COINBASE_ACCESS_TOKEN environment variable
app.get('/api/coinbase/accounts', async (req, res) => {
  const token = process.env.COINBASE_ACCESS_TOKEN;
  if (!token) {
    return res.status(400).json({ error: 'COINBASE_ACCESS_TOKEN required' });
  }

  try {
    const response = await axios.get('https://api.coinbase.com/v2/accounts', {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 15000,
    });
    res.json(response.data);
  } catch (error) {
    console.error('Coinbase API error:', error.message);
    res.status(502).json({ error: 'Coinbase API failed', details: error.message });
  }
});

app.get('/api/coinbase/transactions/:account_id', async (req, res) => {
  const token = process.env.COINBASE_ACCESS_TOKEN;
  if (!token) {
    return res.status(400).json({ error: 'COINBASE_ACCESS_TOKEN required' });
  }

  try {
    const response = await axios.get(
      `https://api.coinbase.com/v2/accounts/${req.params.account_id}/transactions`,
      { headers: { Authorization: `Bearer ${token}` }, timeout: 15000 }
    );
    res.json(response.data);
  } catch (error) {
    console.error('Coinbase transactions error:', error.message);
    res.status(502).json({ error: 'Coinbase API failed', details: error.message });
  }
});

// ─── Binance API ───
// Requires BINANCE_API_KEY and BINANCE_SECRET_KEY
app.get('/api/binance/account', async (req, res) => {
  const API_KEY = process.env.BINANCE_API_KEY;
  const SECRET = process.env.BINANCE_SECRET_KEY;
  
  if (!API_KEY || !SECRET) {
    return res.status(400).json({ error: 'BINANCE_API_KEY and BINANCE_SECRET_KEY required' });
  }

  const timestamp = Date.now();
  const queryString = `timestamp=${timestamp}`;
  const signature = crypto.createHmac('sha256', SECRET).update(queryString).digest('hex');

  try {
    const response = await axios.get(
      `https://api.binance.com/api/v3/account?${queryString}&signature=${signature}`,
      { headers: { 'X-MBX-APIKEY': API_KEY }, timeout: 15000 }
    );
    res.json(response.data);
  } catch (error) {
    console.error('Binance API error:', error.message);
    res.status(502).json({ error: 'Binance API failed', details: error.message });
  }
});

app.get('/api/binance/transactions', async (req, res) => {
  const API_KEY = process.env.BINANCE_API_KEY;
  const SECRET = process.env.BINANCE_SECRET_KEY;
  
  if (!API_KEY || !SECRET) {
    return res.status(400).json({ error: 'BINANCE_API_KEY and BINANCE_SECRET_KEY required' });
  }

  const timestamp = Date.now();
  const queryString = `timestamp=${timestamp}`;
  const signature = crypto.createHmac('sha256', SECRET).update(queryString).digest('hex');

  try {
    // Get all orders (this is simplified - you'd paginate through all symbols)
    const response = await axios.get(
      `https://api.binance.com/api/v3/allOrders?symbol=BTCUSDT&${queryString}&signature=${signature}`,
      { headers: { 'X-MBX-APIKEY': API_KEY }, timeout: 15000 }
    );
    res.json(response.data);
  } catch (error) {
    console.error('Binance transactions error:', error.message);
    res.status(502).json({ error: 'Binance API failed', details: error.message });
  }
});

// ─── Start Server ───
app.listen(PORT, () => {
  console.log(`Portfolio Lens API Proxy running on http://localhost:${PORT}`);
  console.log('Available endpoints:');
  console.log('  GET /health');
  console.log('  GET /api/coingecko/prices?ids=bitcoin,ethereum&vs_currencies=usd');
  console.log('  GET /api/cryptocom/private/get-account-summary  (needs CRYPTO_COM_API_KEY)');
  console.log('  GET /api/coinbase/accounts  (needs COINBASE_ACCESS_TOKEN)');
  console.log('  GET /api/binance/account  (needs BINANCE_API_KEY)');
});
