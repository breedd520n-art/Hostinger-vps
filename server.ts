import dotenv from 'dotenv';
dotenv.config({ override: true });
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const ADMIN_EMAIL = 'uglyhead777@gmail.com';

let firebaseApiKey = '';
try {
  const candidates = [
    path.resolve(__dirname, 'firebase-applet-config.json'),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];
  const fbCfgPath = candidates.find((p) => fs.existsSync(p));
  if (fbCfgPath) {
    const parsed = JSON.parse(fs.readFileSync(fbCfgPath, 'utf8')) as { apiKey?: string };
    firebaseApiKey = parsed.apiKey || '';
  }
} catch {
  firebaseApiKey = '';
}

interface CryptoMarketQuote {
  id: string;
  symbol: string;
  name: string;
  usd: number;
  change_24h: number;
  high_24h: number;
  low_24h: number;
  volume_24h: number;
  market_cap: number;
  sparkline: number[];
}

interface ForexMarketQuote {
  id: string;
  symbol: string;
  name: string;
  rate: number;
  change_24h: number;
  high_24h: number;
  low_24h: number;
  sparkline: number[];
}

interface TechnicalSignal {
  id: string;
  assetId: string;
  symbol: string;
  name: string;
  category: 'crypto' | 'forex';
  side: 'BUY' | 'SELL';
  entry: number;
  takeProfit1: number;
  takeProfit2: number;
  takeProfit3: number;
  stopLoss: number;
  riskRewardRatio: number;
  confidence: number;
  rsi14: number;
  ema9: number;
  ema21: number;
  note: string;
  createdAt: number;
}

interface CandleBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface OrderBookLevel {
  price: number;
  size: number;
  total: number;
}

const CRYPTO_META: Array<{
  id: string;
  cgId: string;
  krakenPair: string | null;
  symbol: string;
  name: string;
}> = [
  { id: 'btc', cgId: 'bitcoin', krakenPair: 'XBTUSD', symbol: 'BTC / USDT', name: 'Bitcoin' },
  { id: 'eth', cgId: 'ethereum', krakenPair: 'ETHUSD', symbol: 'ETH / USDT', name: 'Ethereum' },
  { id: 'sol', cgId: 'solana', krakenPair: 'SOLUSD', symbol: 'SOL / USDT', name: 'Solana' },
  { id: 'xrp', cgId: 'ripple', krakenPair: 'XRPUSD', symbol: 'XRP / USDT', name: 'XRP' },
  { id: 'doge', cgId: 'dogecoin', krakenPair: 'XDGUSD', symbol: 'DOGE / USDT', name: 'Dogecoin' },
  { id: 'ada', cgId: 'cardano', krakenPair: 'ADAUSD', symbol: 'ADA / USDT', name: 'Cardano' },
  { id: 'avax', cgId: 'avalanche-2', krakenPair: 'AVAXUSD', symbol: 'AVAX / USDT', name: 'Avalanche' },
  { id: 'link', cgId: 'chainlink', krakenPair: 'LINKUSD', symbol: 'LINK / USDT', name: 'Chainlink' },
  { id: 'dot', cgId: 'polkadot', krakenPair: 'DOTUSD', symbol: 'DOT / USDT', name: 'Polkadot' },
  { id: 'matic', cgId: 'polygon-ecosystem-token', krakenPair: 'POLUSD', symbol: 'MATIC / USDT', name: 'Polygon' },
  { id: 'ltc', cgId: 'litecoin', krakenPair: 'LTCUSD', symbol: 'LTC / USDT', name: 'Litecoin' },
  { id: 'bnb', cgId: 'binancecoin', krakenPair: null, symbol: 'BNB / USDT', name: 'BNB' },
];

const MINING_COIN_CG_IDS: Record<string, string> = {
  BTC: 'bitcoin',
  ETC: 'ethereum-classic',
  LTC: 'litecoin',
  XMR: 'monero',
  KAS: 'kaspa',
  ZEC: 'zcash',
};

const FOREX_META: Array<{
  id: string;
  currency: string;
  symbol: string;
  name: string;
}> = [
  { id: 'eur_usd', currency: 'EUR', symbol: 'EUR / USD', name: 'Euro / US Dollar' },
  { id: 'gbp_usd', currency: 'GBP', symbol: 'GBP / USD', name: 'British Pound / US Dollar' },
  { id: 'jpy_usd', currency: 'JPY', symbol: 'JPY / USD', name: 'Japanese Yen / US Dollar' },
  { id: 'aud_usd', currency: 'AUD', symbol: 'AUD / USD', name: 'Australian Dollar / US Dollar' },
  { id: 'cad_usd', currency: 'CAD', symbol: 'CAD / USD', name: 'Canadian Dollar / US Dollar' },
  { id: 'chf_usd', currency: 'CHF', symbol: 'CHF / USD', name: 'Swiss Franc / US Dollar' },
  { id: 'nzd_usd', currency: 'NZD', symbol: 'NZD / USD', name: 'New Zealand Dollar / US Dollar' },
];

function computeEMA(values: number[], period: number): number {
  if (values.length === 0) return 0;
  const k = 2 / (period + 1);
  let ema = values[0];
  for (let i = 1; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
  }
  return ema;
}

function computeRSI(values: number[], period = 14): number {
  if (values.length < period + 1) return 50;
  let gains = 0;
  let losses = 0;
  const start = values.length - period - 1;
  for (let i = start + 1; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) gains += diff;
    else losses += Math.abs(diff);
  }
  const avgGain = gains / period;
  const avgLoss = losses / period;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return Number((100 - 100 / (1 + rs)).toFixed(1));
}

function computeVolatilityPct(values: number[]): number {
  if (values.length < 4) return 0.015;
  const recent = values.slice(-24);
  const returns: number[] = [];
  for (let i = 1; i < recent.length; i++) {
    if (recent[i - 1] > 0) {
      returns.push(Math.abs((recent[i] - recent[i - 1]) / recent[i - 1]));
    }
  }
  if (returns.length === 0) return 0.015;
  const avgMove = returns.reduce((sum, v) => sum + v, 0) / returns.length;
  return Math.min(0.06, Math.max(0.004, avgMove * 2.4));
}

function buildSignalFromSeries(params: {
  assetId: string;
  symbol: string;
  name: string;
  category: 'crypto' | 'forex';
  price: number;
  change24h: number;
  series: number[];
  timestamp: number;
}): TechnicalSignal {
  const { assetId, symbol, name, category, price, change24h, series, timestamp } = params;
  const cleanSeries = series.length >= 15 ? series : [price * 0.99, price];
  const ema9 = computeEMA(cleanSeries.slice(-24), 9);
  const ema21 = computeEMA(cleanSeries.slice(-48), 21);
  const rsi14 = computeRSI(cleanSeries, 14);
  const vol = computeVolatilityPct(cleanSeries);

  const emaDiffPct = ema21 > 0 ? ((ema9 - ema21) / ema21) * 100 : 0;
  const bullScore =
    (ema9 >= ema21 ? 1 : -1) +
    (change24h >= 0 ? 1 : -1) +
    (rsi14 < 38 ? 1.5 : rsi14 > 68 ? -1.5 : rsi14 >= 50 ? 0.5 : -0.5);

  const side: 'BUY' | 'SELL' = bullScore >= 0 ? 'BUY' : 'SELL';
  const step = Math.max(vol, category === 'forex' ? 0.0035 : 0.012);

  const tp1 = side === 'BUY' ? price * (1 + step * 1.4) : price * (1 - step * 1.4);
  const tp2 = side === 'BUY' ? price * (1 + step * 2.8) : price * (1 - step * 2.8);
  const tp3 = side === 'BUY' ? price * (1 + step * 4.4) : price * (1 - step * 4.4);
  const sl = side === 'BUY' ? price * (1 - step * 1.15) : price * (1 + step * 1.15);

  const risk = Math.abs(price - sl);
  const avgReward = (Math.abs(tp1 - price) + Math.abs(tp2 - price) + Math.abs(tp3 - price)) / 3;
  const riskRewardRatio = risk > 0 ? Number((avgReward / risk).toFixed(2)) : 2.2;

  const confluence = Math.min(
    96,
    Math.max(
      58,
      Math.round(
        64 +
          Math.min(18, Math.abs(emaDiffPct) * 6) +
          Math.min(12, Math.abs(rsi14 - 50) * 0.45) +
          Math.min(6, Math.abs(change24h))
      )
    )
  );

  let note: string;
  if (side === 'BUY') {
    if (rsi14 < 38) {
      note = `RSI(14) oversold at ${rsi14} near support; mean-reversion bounce setup toward TP1.`;
    } else if (ema9 > ema21) {
      note = `EMA(9) trending above EMA(21) with RSI(14) at ${rsi14}; bullish continuation bias.`;
    } else {
      note = `Positive 24h momentum (${change24h >= 0 ? '+' : ''}${change24h.toFixed(2)}%) holding above intraday pivot.`;
    }
  } else {
    if (rsi14 > 68) {
      note = `RSI(14) overbought at ${rsi14}; pullback risk toward lower liquidity zone.`;
    } else if (ema9 < ema21) {
      note = `EMA(9) trading below EMA(21) with RSI(14) at ${rsi14}; bearish continuation bias.`;
    } else {
      note = `Selling pressure (${change24h.toFixed(2)}%) rejecting short-term resistance band.`;
    }
  }

  return {
    id: `${assetId}-${Math.floor(timestamp / 60000)}`,
    assetId,
    symbol,
    name,
    category,
    side,
    entry: price,
    takeProfit1: tp1,
    takeProfit2: tp2,
    takeProfit3: tp3,
    stopLoss: sl,
    riskRewardRatio,
    confidence: confluence,
    rsi14,
    ema9,
    ema21,
    note,
    createdAt: timestamp,
  };
}

interface MarketPayload {
  crypto: Record<string, CryptoMarketQuote>;
  forex: Record<string, ForexMarketQuote>;
  miningPrices: Record<string, number>;
  signals: TechnicalSignal[];
  source: 'live' | 'cached' | 'fallback';
  updated: string;
  timestamp: string;
}

const FALLBACK_MARKET: MarketPayload = {
  crypto: {
    btc: { id: 'btc', symbol: 'BTC / USDT', name: 'Bitcoin', usd: 47483, change_24h: -0.52, high_24h: 48100, low_24h: 46205, volume_24h: 31399088481, market_cap: 955247490265, sparkline: [] },
    eth: { id: 'eth', symbol: 'ETH / USDT', name: 'Ethereum', usd: 1434.54, change_24h: -1.27, high_24h: 1475, low_24h: 1410, volume_24h: 12400000000, market_cap: 173000000000, sparkline: [] },
    sol: { id: 'sol', symbol: 'SOL / USDT', name: 'Solana', usd: 60.05, change_24h: 0.88, high_24h: 62.1, low_24h: 58.4, volume_24h: 2100000000, market_cap: 28500000000, sparkline: [] },
    xrp: { id: 'xrp', symbol: 'XRP / USDT', name: 'XRP', usd: 2.18, change_24h: 1.45, high_24h: 2.24, low_24h: 2.09, volume_24h: 1850000000, market_cap: 124000000000, sparkline: [] },
    doge: { id: 'doge', symbol: 'DOGE / USDT', name: 'Dogecoin', usd: 0.145, change_24h: -0.84, high_24h: 0.151, low_24h: 0.141, volume_24h: 820000000, market_cap: 21000000000, sparkline: [] },
    ada: { id: 'ada', symbol: 'ADA / USDT', name: 'Cardano', usd: 0.42, change_24h: 0.62, high_24h: 0.435, low_24h: 0.408, volume_24h: 410000000, market_cap: 15000000000, sparkline: [] },
    avax: { id: 'avax', symbol: 'AVAX / USDT', name: 'Avalanche', usd: 18.4, change_24h: 2.1, high_24h: 19.0, low_24h: 17.8, volume_24h: 390000000, market_cap: 7600000000, sparkline: [] },
    link: { id: 'link', symbol: 'LINK / USDT', name: 'Chainlink', usd: 11.8, change_24h: -0.4, high_24h: 12.1, low_24h: 11.5, volume_24h: 280000000, market_cap: 7400000000, sparkline: [] },
    dot: { id: 'dot', symbol: 'DOT / USDT', name: 'Polkadot', usd: 4.15, change_24h: 1.15, high_24h: 4.28, low_24h: 4.02, volume_24h: 190000000, market_cap: 6100000000, sparkline: [] },
    matic: { id: 'matic', symbol: 'MATIC / USDT', name: 'Polygon', usd: 0.34, change_24h: -1.65, high_24h: 0.355, low_24h: 0.332, volume_24h: 165000000, market_cap: 3400000000, sparkline: [] },
    ltc: { id: 'ltc', symbol: 'LTC / USDT', name: 'Litecoin', usd: 76.4, change_24h: 0.92, high_24h: 78.1, low_24h: 74.9, volume_24h: 410000000, market_cap: 5750000000, sparkline: [] },
    bnb: { id: 'bnb', symbol: 'BNB / USDT', name: 'BNB', usd: 585.2, change_24h: 1.84, high_24h: 594.0, low_24h: 572.5, volume_24h: 1450000000, market_cap: 85000000000, sparkline: [] },
  },
  forex: {
    eur_usd: { id: 'eur_usd', symbol: 'EUR / USD', name: 'Euro / US Dollar', rate: 1.0846, change_24h: 0.14, high_24h: 1.0872, low_24h: 1.0819, sparkline: [] },
    gbp_usd: { id: 'gbp_usd', symbol: 'GBP / USD', name: 'British Pound / US Dollar', rate: 1.2991, change_24h: 0.08, high_24h: 1.3018, low_24h: 1.2962, sparkline: [] },
    jpy_usd: { id: 'jpy_usd', symbol: 'JPY / USD', name: 'Japanese Yen / US Dollar', rate: 0.006224, change_24h: -0.11, high_24h: 0.006245, low_24h: 0.006205, sparkline: [] },
    aud_usd: { id: 'aud_usd', symbol: 'AUD / USD', name: 'Australian Dollar / US Dollar', rate: 0.6578, change_24h: -0.18, high_24h: 0.6601, low_24h: 0.6559, sparkline: [] },
    cad_usd: { id: 'cad_usd', symbol: 'CAD / USD', name: 'Canadian Dollar / US Dollar', rate: 0.7012, change_24h: 0.05, high_24h: 0.7031, low_24h: 0.6994, sparkline: [] },
    chf_usd: { id: 'chf_usd', symbol: 'CHF / USD', name: 'Swiss Franc / US Dollar', rate: 1.169, change_24h: -0.04, high_24h: 1.1715, low_24h: 1.1668, sparkline: [] },
    nzd_usd: { id: 'nzd_usd', symbol: 'NZD / USD', name: 'New Zealand Dollar / US Dollar', rate: 0.5404, change_24h: 0.12, high_24h: 0.5425, low_24h: 0.5387, sparkline: [] },
  },
  miningPrices: { BTC: 47483, ETC: 16.5, LTC: 76.4, XMR: 185, KAS: 0.095, ZEC: 34.2 },
  signals: [],
  source: 'fallback',
  updated: new Date().toISOString(),
  timestamp: new Date().toISOString(),
};

let marketCache: { payload: MarketPayload; fetchedAt: number } | null = null;
const CACHE_TTL_MS = 25_000;

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 6000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'SmartTracker/1.0' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLiveMarketData(): Promise<MarketPayload> {
  if (marketCache && Date.now() - marketCache.fetchedAt < CACHE_TTL_MS) {
    return { ...marketCache.payload, source: 'cached', timestamp: new Date().toISOString() };
  }

  const allCgIds = Array.from(
    new Set([...CRYPTO_META.map((c) => c.cgId), ...Object.values(MINING_COIN_CG_IDS)])
  ).join(',');

  const endDate = new Date();
  const startDate = new Date(endDate.getTime() - 21 * 86_400_000);
  const startStr = startDate.toISOString().slice(0, 10);
  const endStr = endDate.toISOString().slice(0, 10);
  const symbols = FOREX_META.map((f) => f.currency).join(',');

  const [cgRes, fxRes] = await Promise.allSettled([
    fetchJsonWithTimeout<
      Array<{
        id: string;
        current_price: number;
        price_change_percentage_24h: number | null;
        high_24h: number | null;
        low_24h: number | null;
        total_volume: number | null;
        market_cap: number | null;
        sparkline_in_7d?: { price: number[] };
      }>
    >(
      `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${allCgIds}&sparkline=true&price_change_percentage=24h`
    ),
    fetchJsonWithTimeout<{
      rates: Record<string, Record<string, number>>;
      end_date: string;
    }>(`https://api.frankfurter.dev/v1/${startStr}..${endStr}?base=USD&symbols=${symbols}`),
  ]);

  const now = Date.now();
  const cryptoMap: Record<string, CryptoMarketQuote> = { ...FALLBACK_MARKET.crypto };
  const miningPrices: Record<string, number> = { ...FALLBACK_MARKET.miningPrices };
  let gotLiveCrypto = false;

  if (cgRes.status === 'fulfilled' && Array.isArray(cgRes.value) && cgRes.value.length > 0) {
    gotLiveCrypto = true;
    const byId = new Map(cgRes.value.map((row) => [row.id, row]));

    for (const meta of CRYPTO_META) {
      const row = byId.get(meta.cgId);
      if (row && typeof row.current_price === 'number') {
        const spark = row.sparkline_in_7d?.price?.slice(-48) ?? [];
        cryptoMap[meta.id] = {
          id: meta.id,
          symbol: meta.symbol,
          name: meta.name,
          usd: row.current_price,
          change_24h: Number((row.price_change_percentage_24h ?? 0).toFixed(2)),
          high_24h: row.high_24h ?? row.current_price * 1.02,
          low_24h: row.low_24h ?? row.current_price * 0.98,
          volume_24h: row.total_volume ?? 0,
          market_cap: row.market_cap ?? 0,
          sparkline: spark,
        };
      }
    }

    for (const [coin, cgId] of Object.entries(MINING_COIN_CG_IDS)) {
      const row = byId.get(cgId);
      if (row && typeof row.current_price === 'number') {
        miningPrices[coin] = row.current_price;
      }
    }
  }

  const forexMap: Record<string, ForexMarketQuote> = { ...FALLBACK_MARKET.forex };
  let gotLiveForex = false;

  if (fxRes.status === 'fulfilled' && fxRes.value && fxRes.value.rates) {
    const dates = Object.keys(fxRes.value.rates).sort();
    if (dates.length >= 2) {
      gotLiveForex = true;
      const latestDate = dates[dates.length - 1];
      const prevDate = dates[dates.length - 2];

      for (const meta of FOREX_META) {
        const usdToForeignLatest = fxRes.value.rates[latestDate]?.[meta.currency];
        const usdToForeignPrev = fxRes.value.rates[prevDate]?.[meta.currency];
        if (usdToForeignLatest && usdToForeignPrev) {
          const rate = 1 / usdToForeignLatest;
          const prevRate = 1 / usdToForeignPrev;
          const change24h = ((rate - prevRate) / prevRate) * 100;
          const spark = dates
            .map((d) => {
              const v = fxRes.value.rates[d]?.[meta.currency];
              return v ? 1 / v : null;
            })
            .filter((v): v is number => v !== null);
          forexMap[meta.id] = {
            id: meta.id,
            symbol: meta.symbol,
            name: meta.name,
            rate,
            change_24h: Number(change24h.toFixed(2)),
            high_24h: Math.max(...spark.slice(-5)),
            low_24h: Math.min(...spark.slice(-5)),
            sparkline: spark,
          };
        }
      }
    }
  }

  // Generate real technical indicator signals across all tracked markets
  const signals: TechnicalSignal[] = [];
  for (const meta of CRYPTO_META) {
    const q = cryptoMap[meta.id];
    if (q) {
      signals.push(
        buildSignalFromSeries({
          assetId: q.id,
          symbol: q.symbol,
          name: q.name,
          category: 'crypto',
          price: q.usd,
          change24h: q.change_24h,
          series: q.sparkline,
          timestamp: now,
        })
      );
    }
  }
  for (const meta of FOREX_META) {
    const q = forexMap[meta.id];
    if (q) {
      signals.push(
        buildSignalFromSeries({
          assetId: q.id,
          symbol: q.symbol,
          name: q.name,
          category: 'forex',
          price: q.rate,
          change24h: q.change_24h,
          series: q.sparkline,
          timestamp: now,
        })
      );
    }
  }

  signals.sort((a, b) => b.confidence - a.confidence);

  const payload: MarketPayload = {
    crypto: cryptoMap,
    forex: forexMap,
    miningPrices,
    signals,
    source: gotLiveCrypto || gotLiveForex ? 'live' : 'fallback',
    updated: new Date().toISOString(),
    timestamp: new Date().toISOString(),
  };

  if (gotLiveCrypto || gotLiveForex) {
    marketCache = { payload, fetchedAt: Date.now() };
  }
  return payload;
}

const detailCache = new Map<
  string,
  { candles: CandleBar[]; asks: OrderBookLevel[]; bids: OrderBookLevel[]; source: string; fetchedAt: number }
>();

function buildSyntheticBookFromMid(mid: number, category: 'crypto' | 'forex'): {
  asks: OrderBookLevel[];
  bids: OrderBookLevel[];
} {
  const spread = category === 'forex' ? mid * 0.00012 : mid * 0.00035;
  const step = category === 'forex' ? mid * 0.00018 : mid * 0.00045;
  const asks: OrderBookLevel[] = [];
  const bids: OrderBookLevel[] = [];
  let askTotal = 0;
  let bidTotal = 0;
  for (let i = 0; i < 12; i++) {
    const askSize = Number((1.2 + ((i * 7) % 5) * 0.65).toFixed(4));
    const bidSize = Number((1.35 + ((i * 5) % 5) * 0.6).toFixed(4));
    askTotal += askSize;
    bidTotal += bidSize;
    asks.push({ price: mid + spread + i * step, size: askSize, total: Number(askTotal.toFixed(2)) });
    bids.push({ price: mid - spread - i * step, size: bidSize, total: Number(bidTotal.toFixed(2)) });
  }
  return { asks: asks.reverse(), bids };
}

async function fetchMarketDetail(assetId: string, timeframe: string) {
  const cacheKey = `${assetId}:${timeframe}`;
  const cached = detailCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < 20_000) {
    return cached;
  }

  const cryptoMeta = CRYPTO_META.find((c) => c.id === assetId);
  const forexMeta = FOREX_META.find((f) => f.id === assetId);
  const market = await fetchLiveMarketData();

  let candles: CandleBar[] = [];
  let asks: OrderBookLevel[] = [];
  let bids: OrderBookLevel[] = [];
  let source = 'live';

  if (cryptoMeta) {
    const intervalMap: Record<string, number> = {
      '15m': 15,
      '1h': 60,
      '4h': 240,
      '1d': 1440,
    };
    const krakenInterval = intervalMap[timeframe] ?? 60;

    if (cryptoMeta.krakenPair) {
      const [ohlcRes, depthRes] = await Promise.allSettled([
        fetchJsonWithTimeout<{
          error: string[];
          result: Record<string, Array<[number, string, string, string, string, string, string, number]>>;
        }>(`https://api.kraken.com/0/public/OHLC?pair=${cryptoMeta.krakenPair}&interval=${krakenInterval}`),
        fetchJsonWithTimeout<{
          error: string[];
          result: Record<string, { asks: Array<[string, string, number]>; bids: Array<[string, string, number]> }>;
        }>(`https://api.kraken.com/0/public/Depth?pair=${cryptoMeta.krakenPair}&count=12`),
      ]);

      if (ohlcRes.status === 'fulfilled' && ohlcRes.value.error.length === 0) {
        const keys = Object.keys(ohlcRes.value.result).filter((k) => k !== 'last');
        const rows = keys.length > 0 ? ohlcRes.value.result[keys[0]] : [];
        if (Array.isArray(rows) && rows.length > 0) {
          candles = rows.slice(-48).map((r) => ({
            time: r[0] * 1000,
            open: parseFloat(r[1]),
            high: parseFloat(r[2]),
            low: parseFloat(r[3]),
            close: parseFloat(r[4]),
            volume: parseFloat(r[6]),
          }));
        }
      }

      if (depthRes.status === 'fulfilled' && depthRes.value.error.length === 0) {
        const keys = Object.keys(depthRes.value.result);
        const book = keys.length > 0 ? depthRes.value.result[keys[0]] : null;
        if (book && Array.isArray(book.asks) && Array.isArray(book.bids)) {
          let askTotal = 0;
          asks = book.asks
            .slice(0, 12)
            .map(([p, s]) => {
              const size = parseFloat(s);
              askTotal += size;
              return { price: parseFloat(p), size, total: Number(askTotal.toFixed(2)) };
            })
            .reverse();

          let bidTotal = 0;
          bids = book.bids.slice(0, 12).map(([p, s]) => {
            const size = parseFloat(s);
            bidTotal += size;
            return { price: parseFloat(p), size, total: Number(bidTotal.toFixed(2)) };
          });
        }
      }
    }

    if (candles.length === 0) {
      const days = timeframe === '1d' ? '30' : timeframe === '4h' ? '7' : '1';
      try {
        const cgOhlc = await fetchJsonWithTimeout<Array<[number, number, number, number, number]>>(
          `https://api.coingecko.com/api/v3/coins/${cryptoMeta.cgId}/ohlc?vs_currency=usd&days=${days}`
        );
        if (Array.isArray(cgOhlc) && cgOhlc.length > 0) {
          candles = cgOhlc.slice(-48).map(([t, o, h, l, c]) => ({
            time: t,
            open: o,
            high: h,
            low: l,
            close: c,
            volume: 0,
          }));
        }
      } catch {
        // Fallback to sparkline-derived bars below
      }
    }

    const quote = market.crypto[assetId];
    if (candles.length === 0 && quote) {
      source = 'derived';
      const pts = quote.sparkline.length > 2 ? quote.sparkline : [quote.usd * 0.99, quote.usd];
      candles = pts.slice(0, -1).map((v, idx) => {
        const next = pts[idx + 1];
        const wick = Math.abs(next - v) * 0.35;
        return {
          time: Date.now() - (pts.length - idx) * 3600_000,
          open: v,
          high: Math.max(v, next) + wick,
          low: Math.min(v, next) - wick,
          close: next,
          volume: 0,
        };
      });
    }

    if ((asks.length === 0 || bids.length === 0) && quote) {
      const fallbackBook = buildSyntheticBookFromMid(quote.usd, 'crypto');
      asks = fallbackBook.asks;
      bids = fallbackBook.bids;
    }
  } else if (forexMeta) {
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - 60 * 86_400_000);
    const startStr = startDate.toISOString().slice(0, 10);
    const endStr = endDate.toISOString().slice(0, 10);
    const fxQuote = market.forex[assetId];

    try {
      const series = await fetchJsonWithTimeout<{ rates: Record<string, Record<string, number>> }>(
        `https://api.frankfurter.dev/v1/${startStr}..${endStr}?base=USD&symbols=${forexMeta.currency}`
      );
      const dates = Object.keys(series.rates).sort();
      const values = dates
        .map((d) => {
          const r = series.rates[d]?.[forexMeta.currency];
          return r ? { t: new Date(d).getTime(), val: 1 / r } : null;
        })
        .filter((x): x is { t: number; val: number } => x !== null);

      for (let i = 1; i < values.length; i++) {
        const prev = values[i - 1].val;
        const curr = values[i].val;
        const wick = Math.max(Math.abs(curr - prev) * 0.4, curr * 0.0012);
        candles.push({
          time: values[i].t,
          open: prev,
          high: Math.max(prev, curr) + wick,
          low: Math.min(prev, curr) - wick,
          close: curr,
          volume: 0,
        });
      }
    } catch {
      source = 'derived';
    }

    if (fxQuote) {
      const book = buildSyntheticBookFromMid(fxQuote.rate, 'forex');
      asks = book.asks;
      bids = book.bids;
    }
  }

  const result = { candles, asks, bids, source, fetchedAt: Date.now() };
  detailCache.set(cacheKey, result);
  return result;
}

const githubSessions = new Map<
  string,
  { login: string; name: string | null; email: string | null; avatarUrl: string; accessToken: string }
>();

const githubPendingStates = new Map<string, { nonceHash: string; expiresAt: number }>();

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      try {
        out[k] = decodeURIComponent(v);
      } catch {
        out[k] = v;
      }
    }
  }
  return out;
}

function getAppBaseUrl(req?: express.Request): string {
  const envUrl = (process.env.APP_URL || '').trim();
  if (envUrl) return envUrl.replace(/\/+$/, '');
  if (req) {
    const forwardedHost = req.headers['x-forwarded-host'];
    const host = (Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost) || req.headers.host;
    if (host) {
      const forwardedProto = req.headers['x-forwarded-proto'];
      const proto =
        (Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto) ||
        (host.includes('localhost') || host.startsWith('127.') ? 'http' : 'https');
      return `${proto}://${host}`.replace(/\/+$/, '');
    }
  }
  return `http://localhost:${PORT}`;
}

export async function createApp(): Promise<express.Express> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  const isValidGithubClientId = (val: string | undefined): val is string => {
    const trimmed = (val || '').trim();
    return Boolean(trimmed && !/^https?:\/\//i.test(trimmed) && !trimmed.includes('/') && !/\s/.test(trimmed));
  };

  app.get('/api/auth/github/status', (req, res) => {
    const rawClientId = (process.env.GITHUB_CLIENT_ID || '').trim();
    const rawSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim();
    const validClientId = isValidGithubClientId(rawClientId);
    const configured = Boolean(validClientId && rawSecret);
    const configIssue =
      rawClientId && !validClientId
        ? 'GITHUB_CLIENT_ID looks like a URL instead of a GitHub OAuth App Client ID (from github.com/settings/developers).'
        : null;
    const cookies = parseCookies(req.headers.cookie);
    const sid = cookies['st_gh_sid'];
    const session = sid ? githubSessions.get(sid) : undefined;
    res.json({
      configured,
      configIssue,
      connected: Boolean(session),
      account: session
        ? { login: session.login, name: session.name, email: session.email, avatarUrl: session.avatarUrl }
        : null,
      callbackUrl: `${getAppBaseUrl(req)}/auth/github/callback`,
    });
  });

  app.get('/api/auth/github/url', (req, res) => {
    const clientId = (process.env.GITHUB_CLIENT_ID || '').trim();
    if (!isValidGithubClientId(clientId)) {
      res.status(400).json({
        error:
          'GITHUB_CLIENT_ID must be your GitHub OAuth App Client ID (from https://github.com/settings/developers), not a GitHub profile URL.',
      });
      return;
    }

    const now = Date.now();
    for (const [k, v] of githubPendingStates.entries()) {
      if (v.expiresAt <= now) githubPendingStates.delete(k);
    }
    while (githubPendingStates.size >= 1000) {
      const oldest = githubPendingStates.keys().next().value;
      if (!oldest) break;
      githubPendingStates.delete(oldest);
    }

    const state = crypto.randomBytes(32).toString('hex');
    const nonce = crypto.randomBytes(32).toString('hex');
    githubPendingStates.set(state, {
      nonceHash: sha256Hex(nonce),
      expiresAt: now + 10 * 60_000,
    });

    res.cookie('st_gh_state_nonce', nonce, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/auth/github/callback',
      maxAge: 10 * 60 * 1000,
    });

    const redirectUri = `${getAppBaseUrl(req)}/auth/github/callback`;
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: 'read:user user:email repo',
      state,
    });
    res.json({ url: `https://github.com/login/oauth/authorize?${params.toString()}` });
  });

  const handleGithubCallback = async (req: express.Request, res: express.Response) => {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const clientId = process.env.GITHUB_CLIENT_ID;
    const clientSecret = process.env.GITHUB_CLIENT_SECRET;

    const cookies = parseCookies(req.headers.cookie);
    const cookieNonce = cookies['st_gh_state_nonce'];
    res.clearCookie('st_gh_state_nonce', {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/auth/github/callback',
    });

    const pending = state ? githubPendingStates.get(state) : undefined;
    if (state) githubPendingStates.delete(state);

    const stateValid = (() => {
      if (!pending || !cookieNonce || pending.expiresAt <= Date.now()) return false;
      const expectedBuf = Buffer.from(pending.nonceHash, 'utf8');
      const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
      return (
        expectedBuf.length === actualBuf.length &&
        crypto.timingSafeEqual(expectedBuf, actualBuf)
      );
    })();

    if (!code || !stateValid || !clientId || !clientSecret) {
      res.status(400).send(`<!doctype html><html><body style="background:#090d16;color:#fca5a5;font-family:system-ui,sans-serif;padding:24px;"><script>if(window.opener){window.opener.postMessage({type:'GITHUB_OAUTH_ERROR',error:'Invalid OAuth state or missing credentials.'},window.location.origin);window.close();}</script><p>GitHub OAuth failed: invalid authorization state or missing credentials.</p></body></html>`);
      return;
    }

    try {
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          redirect_uri: `${getAppBaseUrl(req)}/auth/github/callback`,
        }),
      });
      const tokenData = (await tokenRes.json()) as { access_token?: string; error?: string };
      if (!tokenData.access_token) {
        res.status(400).send(`<p>GitHub OAuth failed: ${tokenData.error || 'No access token returned'}</p>`);
        return;
      }

      const [userRes, emailsRes] = await Promise.all([
        fetch('https://api.github.com/user', {
          headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
            'User-Agent': 'SmartTracker/1.0',
            Accept: 'application/vnd.github+json',
          },
        }),
        fetch('https://api.github.com/user/emails', {
          headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
            'User-Agent': 'SmartTracker/1.0',
            Accept: 'application/vnd.github+json',
          },
        }),
      ]);

      const ghUser = (await userRes.json()) as { login: string; name: string | null; email: string | null; avatar_url: string };
      let primaryEmail = ghUser.email;
      if (!primaryEmail && emailsRes.ok) {
        const emails = (await emailsRes.json()) as Array<{ email: string; primary: boolean }>;
        primaryEmail = emails.find((e) => e.primary)?.email ?? emails[0]?.email ?? null;
      }

      const sid = crypto.randomBytes(32).toString('hex');
      githubSessions.set(sid, {
        login: ghUser.login,
        name: ghUser.name,
        email: primaryEmail,
        avatarUrl: ghUser.avatar_url,
        accessToken: tokenData.access_token,
      });

      res.cookie('st_gh_sid', sid, {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        path: '/',
        maxAge: 7 * 24 * 3600 * 1000,
      });

      const safeLogin = JSON.stringify(ghUser.login).replace(/</g, '\\u003c');
      res.send(`<!doctype html>
<html>
  <body style="background:#090d16;color:#f1f5f9;font-family:system-ui,sans-serif;padding:24px;">
    <script>
      if (window.opener) {
        window.opener.postMessage({ type: 'GITHUB_OAUTH_SUCCESS', login: ${safeLogin} }, window.location.origin);
        window.close();
      } else {
        window.location.href = '/';
      }
    </script>
    <p>GitHub account connected. You can close this window.</p>
  </body>
</html>`);
    } catch (err) {
      res.status(500).send(`<p>OAuth error: ${err instanceof Error ? err.message : 'Unknown error'}</p>`);
    }
  };

  app.get(['/auth/github/callback', '/auth/github/callback/'], handleGithubCallback);

  app.post('/api/auth/github/logout', (req, res) => {
    const expectedOrigin = new URL(getAppBaseUrl(req)).origin;
    if (req.headers.origin !== expectedOrigin) {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
    const cookies = parseCookies(req.headers.cookie);
    const sid = cookies['st_gh_sid'];
    if (sid) githubSessions.delete(sid);
    res.clearCookie('st_gh_sid', { httpOnly: true, secure: true, sameSite: 'none', path: '/' });
    res.json({ ok: true });
  });

  app.get('/api/market-data', async (_req, res) => {
    try {
      const payload = await fetchLiveMarketData();
      res.json(payload);
    } catch (error) {
      res.status(500).json({
        ...FALLBACK_MARKET,
        error: error instanceof Error ? error.message : 'Failed to fetch market data',
      });
    }
  });

  app.get('/api/market-detail/:assetId', async (req, res) => {
    const assetId = String(req.params.assetId || 'btc');
    const timeframe = String(req.query.timeframe || '1h');
    try {
      const detail = await fetchMarketDetail(assetId, timeframe);
      res.json(detail);
    } catch (error) {
      res.status(500).json({
        candles: [],
        asks: [],
        bids: [],
        source: 'error',
        error: error instanceof Error ? error.message : 'Failed to load asset detail',
      });
    }
  });

  // --- Live Mainnet Mining Network & Pool Telemetry ---
  app.get('/api/mining/network', async (_req, res) => {
    try {
      const market = await fetchLiveMarketData();
      const [
        btcBlocksRes,
        btcHashRes,
        btcDiffRes,
        btcPoolsRes,
        etcRes,
        kasRes,
        zecRes,
        ltcBlocksRes,
        xmrRes,
      ] = await Promise.allSettled([
        fetchJsonWithTimeout<Array<{ height: number; timestamp: number; difficulty: number; tx_count: number }>>(
          'https://mempool.space/api/v1/blocks'
        ),
        fetchJsonWithTimeout<{ currentHashrate: number; currentDifficulty: number }>(
          'https://mempool.space/api/v1/mining/hashrate/3d'
        ),
        fetchJsonWithTimeout<{ progressPercent: number; difficultyChange: number; remainingBlocks: number }>(
          'https://mempool.space/api/v1/difficulty-adjustment'
        ),
        fetchJsonWithTimeout<{ pools: Array<{ name: string; blockCount: number; rank: number }> }>(
          'https://mempool.space/api/v1/mining/pools/1w'
        ),
        fetchJsonWithTimeout<{
          hashrate: number;
          minersTotal: number;
          luck: number;
          nodes: Array<{ height: string; difficulty: string; networkhashps: string; avgBlockTime: string }>;
        }>('https://etc.2miners.com/api/stats'),
        fetchJsonWithTimeout<{
          hashrate: number;
          minersTotal: number;
          luck: number;
          nodes: Array<{ height: string; difficulty: string; networkhashps: string; avgBlockTime: string }>;
        }>('https://kas.2miners.com/api/stats'),
        fetchJsonWithTimeout<{
          hashrate: number;
          minersTotal: number;
          luck: number;
          nodes: Array<{ height: string; difficulty: string; networkhashps: string; avgBlockTime: string }>;
        }>('https://zec.2miners.com/api/stats'),
        fetchJsonWithTimeout<Array<{ height: number; timestamp: number; difficulty: number; tx_count: number }>>(
          'https://litecoinspace.org/api/v1/blocks'
        ),
        fetchJsonWithTimeout<{
          pool_statistics: {
            hashRate: number;
            miners: number;
            lastBlockFound: number;
            lastBlockFoundTime: number;
            totalBlocksFound: number;
          };
          network_statistics?: { difficulty?: number; height?: number; value?: number };
        }>('https://api.moneroocean.stream/pool/stats'),
      ]);

      const btcBlocks = btcBlocksRes.status === 'fulfilled' ? btcBlocksRes.value.slice(0, 6) : [];
      const btcHash = btcHashRes.status === 'fulfilled' ? btcHashRes.value : null;
      const btcDiff = btcDiffRes.status === 'fulfilled' ? btcDiffRes.value : null;
      const btcTopPools = btcPoolsRes.status === 'fulfilled' ? (btcPoolsRes.value.pools || []).slice(0, 5) : [];

      const twoMinersMap = (
        coin: 'ETC' | 'KAS' | 'ZEC',
        r: PromiseSettledResult<{
          hashrate: number;
          minersTotal: number;
          luck: number;
          nodes: Array<{ height: string; difficulty: string; networkhashps: string; avgBlockTime: string }>;
        }>
      ) => {
        if (r.status !== 'fulfilled') {
          return {
            coin,
            blockHeight: 0,
            networkHashrate: 0,
            poolHashrate: 0,
            activeMiners: 0,
            difficulty: 0,
            priceUsd: market.miningPrices[coin] ?? 0,
            source: 'unavailable',
          };
        }
        const node = r.value.nodes?.[0];
        return {
          coin,
          blockHeight: Number(node?.height || 0),
          networkHashrate: Number(node?.networkhashps || 0),
          poolHashrate: Number(r.value.hashrate || 0),
          activeMiners: Number(r.value.minersTotal || 0),
          difficulty: Number(node?.difficulty || 0),
          priceUsd: market.miningPrices[coin] ?? 0,
          source: '2miners-live',
        };
      };

      const ltcBlocks = ltcBlocksRes.status === 'fulfilled' ? ltcBlocksRes.value.slice(0, 3) : [];
      const xmrStats = xmrRes.status === 'fulfilled' ? xmrRes.value : null;

      res.json({
        coins: {
          BTC: {
            coin: 'BTC',
            blockHeight: btcBlocks[0]?.height ?? 0,
            networkHashrate: btcHash?.currentHashrate ?? 0,
            poolHashrate: btcHash?.currentHashrate ?? 0,
            activeMiners: 0,
            difficulty: btcHash?.currentDifficulty ?? btcBlocks[0]?.difficulty ?? 0,
            priceUsd: market.miningPrices.BTC ?? 0,
            retargetProgressPct: btcDiff?.progressPercent ?? 0,
            retargetChangePct: btcDiff?.difficultyChange ?? 0,
            remainingBlocks: btcDiff?.remainingBlocks ?? 0,
            source: 'mempool.space',
          },
          ETC: twoMinersMap('ETC', etcRes),
          KAS: twoMinersMap('KAS', kasRes),
          ZEC: twoMinersMap('ZEC', zecRes),
          LTC: {
            coin: 'LTC',
            blockHeight: ltcBlocks[0]?.height ?? 0,
            networkHashrate: 0,
            poolHashrate: 0,
            activeMiners: 0,
            difficulty: ltcBlocks[0]?.difficulty ?? 0,
            priceUsd: market.miningPrices.LTC ?? 0,
            source: 'litecoinspace.org',
          },
          XMR: {
            coin: 'XMR',
            blockHeight: xmrStats?.network_statistics?.height ?? xmrStats?.pool_statistics?.lastBlockFound ?? 0,
            networkHashrate: 0,
            poolHashrate: xmrStats?.pool_statistics?.hashRate ?? 0,
            activeMiners: xmrStats?.pool_statistics?.miners ?? 0,
            difficulty: xmrStats?.network_statistics?.difficulty ?? 0,
            priceUsd: market.miningPrices.XMR ?? 0,
            source: 'moneroocean.stream',
          },
        },
        recentBtcBlocks: btcBlocks.map((b) => ({
          height: b.height,
          timestamp: b.timestamp * 1000,
          txCount: b.tx_count,
          difficulty: b.difficulty,
        })),
        topBtcPools: btcTopPools,
        updated: new Date().toISOString(),
      });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to load mining network stats',
      });
    }
  });

  const STRATUM_ENDPOINTS: Record<
    string,
    { host: string; port: number; protocol: 'stratum1' | 'ethproxy' | 'cryptonight'; poolName: string }
  > = {
    'BTC:pool': { host: 'mine.ocean.xyz', port: 3334, protocol: 'stratum1', poolName: 'OCEAN BTC Pool' },
    'BTC:solo': { host: 'solo.ckpool.org', port: 3333, protocol: 'stratum1', poolName: 'Solo CKPool BTC' },
    'ETC:pool': { host: 'etc.2miners.com', port: 1010, protocol: 'ethproxy', poolName: '2Miners ETC Pool' },
    'ETC:solo': { host: 'solo-etc.2miners.com', port: 5050, protocol: 'ethproxy', poolName: '2Miners ETC Solo' },
    'KAS:pool': { host: 'kas.2miners.com', port: 2020, protocol: 'stratum1', poolName: '2Miners KAS Pool' },
    'KAS:solo': { host: 'solo-kas.2miners.com', port: 7070, protocol: 'stratum1', poolName: '2Miners KAS Solo' },
    'ZEC:pool': { host: 'zec.2miners.com', port: 1010, protocol: 'stratum1', poolName: '2Miners ZEC Pool' },
    'ZEC:solo': { host: 'solo-zec.2miners.com', port: 9090, protocol: 'stratum1', poolName: '2Miners ZEC Solo' },
    'XMR:pool': { host: 'gulf.moneroocean.stream', port: 10128, protocol: 'cryptonight', poolName: 'MoneroOcean Pool' },
    'XMR:solo': { host: 'de.monero.herominers.com', port: 1111, protocol: 'cryptonight', poolName: 'HeroMiners XMR Solo' },
    'LTC:pool': { host: 'us.litecoinpool.org', port: 3333, protocol: 'stratum1', poolName: 'LitecoinPool' },
    'LTC:solo': { host: 'ltc.solopool.org', port: 8006, protocol: 'stratum1', poolName: 'SoloPool LTC' },
  };

  function parseHumanHashrate(raw: string | number | undefined): number {
    if (typeof raw === 'number') return raw;
    if (!raw || typeof raw !== 'string') return 0;
    const m = raw.trim().match(/^([\d.]+)\s*([KMGTPkmgpt]?)$/);
    if (!m) return Number(raw) || 0;
    const num = parseFloat(m[1]);
    const unit = m[2].toUpperCase();
    const mult: Record<string, number> = {
      '': 1,
      K: 1e3,
      M: 1e6,
      G: 1e9,
      T: 1e12,
      P: 1e15,
    };
    return num * (mult[unit] ?? 1);
  }

  app.get('/api/mining/stratum-test', async (req, res) => {
    const coin = String(req.query.coin || 'BTC').toUpperCase();
    const mode = String(req.query.mode || 'pool').toLowerCase() === 'solo' ? 'solo' : 'pool';
    const target = STRATUM_ENDPOINTS[`${coin}:${mode}`];
    if (!target) {
      res.status(400).json({ ok: false, error: 'Unsupported coin/mode Stratum endpoint.' });
      return;
    }

    const startedAt = Date.now();
    await new Promise<void>((resolve) => {
      let settled = false;
      const socket = net.createConnection({ host: target.host, port: target.port });
      socket.setTimeout(4000);

      const finish = (payload: Record<string, unknown>) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        res.json(payload);
        resolve();
      };

      socket.on('connect', () => {
        const latencyMs = Date.now() - startedAt;
        if (target.protocol === 'stratum1') {
          socket.write('{"id":1,"method":"mining.subscribe","params":["SmartTrackerv8/1.0"]}\n');
        } else if (target.protocol === 'ethproxy') {
          socket.write('{"id":1,"jsonrpc":"2.0","method":"eth_submitLogin","params":["0x0000000000000000000000000000000000000000"]}\n');
        } else {
          // For CryptoNote/RandomX, TCP connect proves live Stratum availability cleanly without unauthenticated fake login spam
          finish({
            ok: true,
            reachable: true,
            host: target.host,
            port: target.port,
            poolName: target.poolName,
            latencyMs,
            banner: 'Stratum TCP handshake confirmed',
          });
        }
      });

      socket.on('data', (buf) => {
        const latencyMs = Date.now() - startedAt;
        const text = buf.toString('utf8').trim().slice(0, 180);
        finish({
          ok: true,
          reachable: true,
          host: target.host,
          port: target.port,
          poolName: target.poolName,
          latencyMs,
          banner: text || 'Stratum JSON-RPC ready',
        });
      });

      socket.on('timeout', () => {
        finish({
          ok: false,
          reachable: false,
          host: target.host,
          port: target.port,
          poolName: target.poolName,
          error: 'TCP connection timed out after 4s.',
        });
      });

      socket.on('error', (err) => {
        finish({
          ok: false,
          reachable: false,
          host: target.host,
          port: target.port,
          poolName: target.poolName,
          error: err.message,
        });
      });
    });
  });

  app.get('/api/mining/worker', async (req, res) => {
    const coin = String(req.query.coin || '').toUpperCase();
    const mode = String(req.query.mode || 'pool').toLowerCase() === 'solo' ? 'solo' : 'pool';
    const address = String(req.query.address || '').trim();
    if (!address || address.length < 10 || !/^[a-zA-Z0-9:._-]+$/.test(address)) {
      res.status(400).json({ error: 'Enter a valid mainnet wallet payout address.' });
      return;
    }

    try {
      if (coin === 'BTC') {
        const data = await fetchJsonWithTimeout<{
          hashrate1m?: string;
          hashrate5m?: string;
          hashrate1hr?: string;
          hashrate1d?: string;
          workers?: number;
          shares?: number;
          bestshare?: number;
        }>(`https://solo.ckpool.org/users/${encodeURIComponent(address)}`);

        res.json({
          found: true,
          pool: 'Solo CKPool (BTC)',
          coin,
          address,
          currentHashrate: parseHumanHashrate(data.hashrate5m || data.hashrate1m),
          avgHashrate24h: parseHumanHashrate(data.hashrate1d || data.hashrate1hr),
          workersOnline: Number(data.workers || 0),
          workersOffline: 0,
          unpaidCoin: 0,
          paidCoin: 0,
          blocksFound: 0,
          message:
            Number(data.shares || 0) > 0
              ? `Active on Solo CKPool · Shares: ${Number(data.shares).toLocaleString()} · Best Share: ${Number(data.bestshare || 0).toLocaleString()}`
              : undefined,
        });
        return;
      }

      if (coin === 'ETC' || coin === 'KAS' || coin === 'ZEC') {
        const sub = coin.toLowerCase();
        const host = mode === 'solo' ? `solo-${sub}.2miners.com` : `${sub}.2miners.com`;
        const data = await fetchJsonWithTimeout<{
          currentHashrate?: number;
          hashrate?: number;
          workersOnline?: number;
          workersOffline?: number;
          stats?: { balance?: number; paid?: number; blocksFound?: number };
          error?: string;
        }>(`https://${host}/api/accounts/${encodeURIComponent(address)}`);

        const divisor = coin === 'KAS' ? 1e8 : coin === 'ZEC' ? 1e8 : 1e9;
        res.json({
          found: true,
          pool: `2Miners ${coin} (${mode === 'solo' ? 'Solo' : 'Pool'})`,
          coin,
          address,
          currentHashrate: Number(data.currentHashrate || 0),
          avgHashrate24h: Number(data.hashrate || 0),
          workersOnline: Number(data.workersOnline || 0),
          workersOffline: Number(data.workersOffline || 0),
          unpaidCoin: Number(data.stats?.balance || 0) / divisor,
          paidCoin: Number(data.stats?.paid || 0) / divisor,
          blocksFound: Number(data.stats?.blocksFound || 0),
        });
        return;
      }

      if (coin === 'XMR') {
        if (mode === 'solo') {
          const data = await fetchJsonWithTimeout<{
            stats?: { hashrate?: number; balance?: string | number; paid?: string | number };
            workers?: Array<{ hashrate?: number }>;
          }>(`https://monero.herominers.com/api/stats_address?address=${encodeURIComponent(address)}`);
          const onlineCount = (data.workers || []).filter((w) => Number(w.hashrate || 0) > 0).length;
          res.json({
            found: true,
            pool: 'HeroMiners XMR (Solo)',
            coin,
            address,
            currentHashrate: Number(data.stats?.hashrate || 0),
            avgHashrate24h: Number(data.stats?.hashrate || 0),
            workersOnline: onlineCount,
            workersOffline: Math.max(0, (data.workers || []).length - onlineCount),
            unpaidCoin: Number(data.stats?.balance || 0) / 1e12,
            paidCoin: Number(data.stats?.paid || 0) / 1e12,
            blocksFound: 0,
          });
          return;
        }

        const data = await fetchJsonWithTimeout<{
          hash?: number;
          hash2?: number;
          amtDue?: number;
          amtPaid?: number;
          validShares?: number;
        }>(`https://api.moneroocean.stream/miner/${encodeURIComponent(address)}/stats`);

        res.json({
          found: true,
          pool: 'MoneroOcean (Pool)',
          coin,
          address,
          currentHashrate: Number(data.hash || 0),
          avgHashrate24h: Number(data.hash2 || 0),
          workersOnline: Number(data.hash || 0) > 0 ? 1 : 0,
          workersOffline: 0,
          unpaidCoin: Number(data.amtDue || 0) / 1e12,
          paidCoin: Number(data.amtPaid || 0) / 1e12,
          blocksFound: 0,
        });
        return;
      }

      res.status(400).json({
        error: `Live public wallet lookup supports BTC (Solo CKPool), ETC/KAS/ZEC (2Miners Pool & Solo), and XMR (MoneroOcean / HeroMiners).`,
      });
    } catch {
      res.json({
        found: false,
        pool:
          coin === 'BTC'
            ? 'Solo CKPool'
            : coin === 'XMR'
            ? mode === 'solo'
              ? 'HeroMiners XMR Solo'
              : 'MoneroOcean'
            : `2Miners ${coin} (${mode === 'solo' ? 'Solo' : 'Pool'})`,
        coin,
        address,
        currentHashrate: 0,
        avgHashrate24h: 0,
        workersOnline: 0,
        workersOffline: 0,
        unpaidCoin: 0,
        paidCoin: 0,
        blocksFound: 0,
        message: 'No active shares or payout history found for this address on the selected pool yet.',
      });
    }
  });

  // --- Hashpower Marketplace API (NiceHash + Mining Rig Rentals) ---
  const MARKETPLACE_ALGO_MAP: Record<
    string,
    { nhAlgo: string; mrrType: string; unitLabel: string; coinUnitHps: number }
  > = {
    BTC: {
      nhAlgo: 'SHA256ASICBOOST',
      mrrType: 'sha256ab',
      unitLabel: 'TH/s',
      coinUnitHps: 1e12,
    },
    ETC: {
      nhAlgo: 'ETCHASH',
      mrrType: 'etchash',
      unitLabel: 'GH/s',
      coinUnitHps: 1e9,
    },
    LTC: {
      nhAlgo: 'SCRYPT',
      mrrType: 'scrypt',
      unitLabel: 'MH/s',
      coinUnitHps: 1e6,
    },
    XMR: {
      nhAlgo: 'RANDOMXMONERO',
      mrrType: 'randomx',
      unitLabel: 'H/s',
      coinUnitHps: 1,
    },
    KAS: {
      nhAlgo: 'KHEAVYHASH',
      mrrType: 'kheavyhash',
      unitLabel: 'GH/s',
      coinUnitHps: 1e9,
    },
    ZEC: {
      nhAlgo: 'EQUIHASH',
      mrrType: 'equihash',
      unitLabel: 'H/s',
      coinUnitHps: 1,
    },
  };

  interface NiceHashAlgoLiveInfo {
    orderPriceBtc: number;
    priceFactor: number;
    marketFactor: number;
    speedText: string;
    minAmountBtc: number;
    minLimit: number;
  }

  let nicehashCache: {
    algos: Record<string, NiceHashAlgoLiveInfo>;
    fetchedAt: number;
  } | null = null;

  async function fetchNiceHashMarketRates() {
    if (nicehashCache && Date.now() - nicehashCache.fetchedAt < 60_000) {
      return nicehashCache.algos;
    }

    const algoList = Object.values(MARKETPLACE_ALGO_MAP).map((m) => m.nhAlgo);
    const [buyRes, ...bookResults] = await Promise.allSettled([
      fetchJsonWithTimeout<{
        miningAlgorithms?: Array<{
          name: string;
          min_limit: number;
          min_amount: number;
          speed_text: string;
        }>;
      }>('https://api2.nicehash.com/main/api/v2/public/buy/info'),
      ...algoList.map((algo) =>
        fetchJsonWithTimeout<{
          stats?: {
            BTC?: {
              marketFactor?: string;
              priceFactor?: string;
              displayPriceFactor?: string;
              orders?: Array<{ price?: string; alive?: boolean }>;
            };
          };
        }>(`https://api2.nicehash.com/main/api/v2/hashpower/orderBook?algorithm=${algo}&size=5`)
      ),
    ]);

    const buyMap: Record<string, { minLimit: number; minAmountBtc: number; speedText: string }> = {};
    if (buyRes.status === 'fulfilled' && Array.isArray(buyRes.value.miningAlgorithms)) {
      for (const row of buyRes.value.miningAlgorithms) {
        buyMap[row.name.toUpperCase()] = {
          minLimit: Number(row.min_limit || 0.001),
          minAmountBtc: Number(row.min_amount || 0.001),
          speedText: row.speed_text || 'TH',
        };
      }
    }

    const algos: Record<string, NiceHashAlgoLiveInfo> = {};
    algoList.forEach((algo, idx) => {
      const bookRes = bookResults[idx];
      const buyMeta = buyMap[algo] || { minLimit: 0.001, minAmountBtc: 0.001, speedText: 'TH' };
      if (bookRes && bookRes.status === 'fulfilled' && bookRes.value?.stats?.BTC) {
        const btcBook = bookRes.value.stats.BTC;
        const orders = (btcBook.orders || []).filter((o) => Number(o.price || 0) > 0);
        const medianOrder = orders[Math.min(1, Math.max(0, orders.length - 1))];
        algos[algo] = {
          orderPriceBtc: Number(medianOrder?.price || 0),
          priceFactor: Number(btcBook.priceFactor || 1e12),
          marketFactor: Number(btcBook.marketFactor || btcBook.priceFactor || 1e12),
          speedText: btcBook.displayPriceFactor || buyMeta.speedText,
          minAmountBtc: buyMeta.minAmountBtc,
          minLimit: buyMeta.minLimit,
        };
      }
    });

    if (Object.keys(algos).length > 0) {
      nicehashCache = { algos, fetchedAt: Date.now() };
    }
    return algos;
  }

  async function nicehashPrivateRequest<T>(
    method: 'GET' | 'POST' | 'DELETE',
    apiPath: string,
    queryStr = '',
    bodyObj?: unknown
  ): Promise<T> {
    const apiKey = process.env.NICEHASH_API_KEY || '';
    const apiSecret = process.env.NICEHASH_API_SECRET || '';
    const orgId = process.env.NICEHASH_ORG_ID || '';
    if (!apiKey || !apiSecret || !orgId) {
      throw new Error('NICEHASH_API_KEY, NICEHASH_API_SECRET, and NICEHASH_ORG_ID are not configured.');
    }

    const timeMs = String(Date.now());
    const nonce = crypto.randomUUID();
    const requestId = crypto.randomUUID();
    const bodyStr = bodyObj !== undefined ? JSON.stringify(bodyObj) : '';

    const signParts = [
      apiKey,
      timeMs,
      nonce,
      '',
      orgId,
      '',
      method,
      apiPath,
      queryStr,
    ];
    if (bodyStr) {
      signParts.push(bodyStr);
    }
    const signature = crypto
      .createHmac('sha256', apiSecret)
      .update(signParts.join('\x00'))
      .digest('hex');

    const url = `https://api2.nicehash.com${apiPath}${queryStr ? `?${queryStr}` : ''}`;
    const res = await fetch(url, {
      method,
      headers: {
        'X-Time': timeMs,
        'X-Nonce': nonce,
        'X-Organization-Id': orgId,
        'X-Request-Id': requestId,
        'X-Auth': `${apiKey}:${signature}`,
        'Content-Type': 'application/json',
        'User-Agent': 'SmartTrackerv8/1.0',
      },
      body: bodyStr || undefined,
    });
    const text = await res.text();
    let parsed: unknown = {};
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      parsed = { errorMessage: text };
    }
    if (!res.ok) {
      const errObj = parsed as { errors?: Array<{ message?: string }>; errorMessage?: string };
      const msg = errObj.errors?.[0]?.message || errObj.errorMessage || `NiceHash HTTP ${res.status}`;
      throw new Error(msg);
    }
    return parsed as T;
  }

  async function mrrPrivateRequest<T>(
    method: 'GET' | 'PUT' | 'POST' | 'DELETE',
    endpoint: string,
    bodyObj?: Record<string, unknown>
  ): Promise<T> {
    const apiKey = process.env.MRR_API_KEY || '';
    const apiSecret = process.env.MRR_API_SECRET || '';
    if (!apiKey || !apiSecret) {
      throw new Error('MRR_API_KEY and MRR_API_SECRET are not configured.');
    }
    const nonce = String(Date.now());
    const signPayload = `${apiKey}${nonce}${endpoint}`;
    const sign = crypto.createHmac('sha1', apiSecret).update(signPayload).digest('hex');

    const res = await fetch(`https://www.miningrigrentals.com/api/v2${endpoint}`, {
      method,
      headers: {
        'x-api-key': apiKey,
        'x-api-sign': sign,
        'x-api-nonce': nonce,
        'Content-Type': 'application/json',
        'User-Agent': 'SmartTrackerv8/1.0',
      },
      body: bodyObj ? JSON.stringify(bodyObj) : undefined,
    });
    const json = (await res.json()) as { success?: boolean; data?: T; message?: string };
    if (!res.ok || json.success === false) {
      throw new Error(json.message || `Mining Rig Rentals HTTP ${res.status}`);
    }
    return (json.data ?? json) as T;
  }

  app.get('/api/mining/marketplace/rates', async (_req, res) => {
    try {
      const [market, nhAlgos] = await Promise.all([fetchLiveMarketData(), fetchNiceHashMarketRates()]);
      const btcPrice = market.miningPrices.BTC || 47483;
      const rates: Record<
        string,
        {
          coin: string;
          nhAlgo: string;
          btcPerUnitDay: number;
          usdPerUnitDay: number;
          speedText: string;
          minAmountBtc: number;
          minLimit: number;
          liveMarketAvailable: boolean;
        }
      > = {};

      for (const [coin, cfg] of Object.entries(MARKETPLACE_ALGO_MAP)) {
        const entry = nhAlgos[cfg.nhAlgo] ?? null;
        const btcPerCoinUnitDay =
          entry && entry.priceFactor > 0
            ? entry.orderPriceBtc * (cfg.coinUnitHps / entry.priceFactor)
            : 0;
        rates[coin] = {
          coin,
          nhAlgo: cfg.nhAlgo,
          btcPerUnitDay: btcPerCoinUnitDay,
          usdPerUnitDay: btcPerCoinUnitDay * btcPrice,
          speedText: entry?.speedText || cfg.unitLabel,
          minAmountBtc: entry?.minAmountBtc ?? 0.001,
          minLimit: entry?.minLimit ?? 0.001,
          liveMarketAvailable: Boolean(entry && btcPerCoinUnitDay > 0),
        };
      }

      res.json({
        nicehashConfigured: Boolean(
          process.env.NICEHASH_API_KEY && process.env.NICEHASH_API_SECRET && process.env.NICEHASH_ORG_ID
        ),
        mrrConfigured: Boolean(process.env.MRR_API_KEY && process.env.MRR_API_SECRET),
        btcPriceUsd: btcPrice,
        rates,
        updated: new Date().toISOString(),
      });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to fetch hashpower marketplace rates',
      });
    }
  });

  app.post('/api/mining/marketplace/order', async (req, res) => {
    const verified = await verifyFirebaseUser(req);
    if (!verified) {
      res.status(401).json({ ok: false, error: 'Verified account sign-in is required to place a marketplace order.' });
      return;
    }

    const body = req.body as {
      provider?: 'nicehash' | 'mrr';
      coin?: string;
      mode?: 'pool' | 'solo';
      walletAddress?: string;
      hashrate?: number;
      durationHours?: number;
    };

    const provider = body.provider === 'mrr' ? 'mrr' : 'nicehash';
    const coin = String(body.coin || '').toUpperCase();
    const mode = body.mode === 'solo' ? 'solo' : 'pool';
    const walletAddress = String(body.walletAddress || '').trim();
    const hashrate = Number(body.hashrate || 0);
    const durationHours = Math.min(720, Math.max(1, Number(body.durationHours || 24)));

    const stratumTarget = STRATUM_ENDPOINTS[`${coin}:${mode}`];
    const algoCfg = MARKETPLACE_ALGO_MAP[coin];
    if (!stratumTarget || !algoCfg) {
      res.status(400).json({ ok: false, error: 'Unsupported coin or mining mode.' });
      return;
    }
    if (!/^[a-zA-Z0-9:._-]{10,160}$/.test(walletAddress)) {
      res.status(400).json({ ok: false, error: 'Enter a valid payout wallet address before placing an order.' });
      return;
    }
    if (!Number.isFinite(hashrate) || hashrate <= 0) {
      res.status(400).json({ ok: false, error: 'Hashrate must be greater than zero.' });
      return;
    }

    if (provider === 'nicehash') {
      const configured = Boolean(
        process.env.NICEHASH_API_KEY && process.env.NICEHASH_API_SECRET && process.env.NICEHASH_ORG_ID
      );
      if (!configured) {
        res.status(503).json({
          ok: false,
          configured: false,
          provider: 'nicehash',
          error:
            'NiceHash API keys are not set in server Secrets yet (NICEHASH_API_KEY, NICEHASH_API_SECRET, NICEHASH_ORG_ID). Use Colocated Fleet or configure NiceHash Secrets to enable instant API purchasing.',
        });
        return;
      }

      try {
        const nhAlgos = await fetchNiceHashMarketRates();
        const rateEntry = nhAlgos[algoCfg.nhAlgo];
        if (!rateEntry || rateEntry.orderPriceBtc <= 0) {
          res.status(502).json({ ok: false, error: `Live NiceHash rate unavailable for ${algoCfg.nhAlgo}.` });
          return;
        }

        const requestedHps = hashrate * algoCfg.coinUnitHps;
        const limitInNhUnits = Math.max(
          rateEntry.minLimit,
          Number((requestedHps / rateEntry.marketFactor).toFixed(4))
        );
        const priceBtc = Number((rateEntry.orderPriceBtc * 1.02).toFixed(4));
        const amountBtc = Math.max(
          rateEntry.minAmountBtc,
          Number(((limitInNhUnits * priceBtc * durationHours) / 24).toFixed(8))
        );

        const poolRes = await nicehashPrivateRequest<{ id: string }>('POST', '/main/api/v2/pool', '', {
          name: `STv8 ${coin} ${mode} ${walletAddress.slice(0, 8)}`,
          algorithm: algoCfg.nhAlgo,
          stratumHostname: stratumTarget.host,
          stratumPort: stratumTarget.port,
          username: coin === 'XMR' && mode === 'solo' ? `solo:${walletAddress}` : walletAddress,
          password: 'x',
          inMoratorium: false,
        });

        const orderRes = await nicehashPrivateRequest<{ id: string }>(
          'POST',
          '/main/api/v2/hashpower/order',
          '',
          {
            market: 'USA',
            type: 'STANDARD',
            algorithm: algoCfg.nhAlgo,
            price: String(priceBtc),
            limit: String(limitInNhUnits),
            amount: String(amountBtc),
            poolId: poolRes.id,
          }
        );

        res.json({
          ok: true,
          provider: 'nicehash',
          externalOrderId: orderRes.id,
          poolId: poolRes.id,
          stratumHost: stratumTarget.host,
          stratumPort: stratumTarget.port,
          amountBtc,
        });
      } catch (err) {
        res.status(502).json({
          ok: false,
          provider: 'nicehash',
          error: err instanceof Error ? err.message : 'NiceHash order execution failed',
        });
      }
      return;
    }

    // Mining Rig Rentals (MRR v2)
    const mrrConfigured = Boolean(process.env.MRR_API_KEY && process.env.MRR_API_SECRET);
    if (!mrrConfigured) {
      res.status(503).json({
        ok: false,
        configured: false,
        provider: 'mrr',
        error:
          'Mining Rig Rentals API keys are not set in server Secrets yet (MRR_API_KEY, MRR_API_SECRET). Use Colocated Miner Fleet below or configure MRR Secrets.',
      });
      return;
    }

    try {
      const rigSearch = await mrrPrivateRequest<{ records?: Array<{ id: string; name: string }> }>(
        'GET',
        `/rig?type=${encodeURIComponent(algoCfg.mrrType)}&count=5`
      );
      const rig = rigSearch.records?.[0];
      if (!rig) {
        res.status(404).json({ ok: false, error: `No available ${algoCfg.mrrType} rigs found on MRR right now.` });
        return;
      }

      const profileRes = await mrrPrivateRequest<{ id: string }>('PUT', '/account/profile', {
        name: `STv8-${coin}-${walletAddress.slice(0, 8)}`,
        algo: algoCfg.mrrType,
        pools: [
          {
            host: stratumTarget.host,
            port: stratumTarget.port,
            user: coin === 'XMR' && mode === 'solo' ? `solo:${walletAddress}` : walletAddress,
            pass: 'x',
          },
        ],
      });

      const rentalRes = await mrrPrivateRequest<{ id: string }>('PUT', '/rental', {
        rig: rig.id,
        length: durationHours,
        profile: profileRes.id,
      });

      res.json({
        ok: true,
        provider: 'mrr',
        externalOrderId: String(rentalRes.id),
        stratumHost: stratumTarget.host,
        stratumPort: stratumTarget.port,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        provider: 'mrr',
        error: err instanceof Error ? err.message : 'Mining Rig Rentals execution failed',
      });
    }
  });

  // --- Live Kraken Authenticated Spot Exchange Routes (Server-Side API Keys Only) ---
  async function verifyFirebaseUser(req: express.Request): Promise<{ email: string; uid: string } | null> {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ') || !firebaseApiKey) return null;
    const idToken = authHeader.slice(7).trim();
    if (!idToken) return null;
    try {
      const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        }
      );
      if (!res.ok) return null;
      const data = (await res.json()) as {
        users?: Array<{ localId: string; email?: string; emailVerified?: boolean }>;
      };
      const u = data.users?.[0];
      if (!u || !u.email || !u.emailVerified) return null;
      return { uid: u.localId, email: u.email };
    } catch {
      return null;
    }
  }

  let lastKrakenNonce = 0;
  async function krakenPrivateRequest<T>(
    apiPath: string,
    params: Record<string, string> = {}
  ): Promise<T> {
    const apiKey = process.env.KRAKEN_API_KEY || '';
    const apiSecret = process.env.KRAKEN_API_SECRET || '';
    if (!apiKey || !apiSecret) {
      throw new Error('KRAKEN_API_KEY and KRAKEN_API_SECRET are not configured.');
    }

    const nowNonce = Date.now() * 1000;
    lastKrakenNonce = Math.max(nowNonce, lastKrakenNonce + 1);
    const nonce = String(lastKrakenNonce);

    const bodyParams = new URLSearchParams({ nonce, ...params }).toString();
    const sha256 = crypto.createHash('sha256').update(nonce + bodyParams).digest();
    const secretBuffer = Buffer.from(apiSecret, 'base64');
    const hmac = crypto
      .createHmac('sha512', secretBuffer)
      .update(Buffer.concat([Buffer.from(apiPath), sha256]))
      .digest('base64');

    const res = await fetch(`https://api.kraken.com${apiPath}`, {
      method: 'POST',
      headers: {
        'API-Key': apiKey,
        'API-Sign': hmac,
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'SmartTrackerv8/1.0',
      },
      body: bodyParams,
    });
    const json = (await res.json()) as { error: string[]; result: T };
    if (json.error && json.error.length > 0) {
      throw new Error(json.error.join(', '));
    }
    return json.result;
  }

  app.get('/api/exchange/status', async (req, res) => {
    const configured = Boolean(process.env.KRAKEN_API_KEY && process.env.KRAKEN_API_SECRET);
    if (!configured) {
      res.json({
        configured: false,
        authorized: false,
        exchange: 'Kraken Spot',
        balances: {},
        openOrders: [],
      });
      return;
    }

    const verified = await verifyFirebaseUser(req);
    if (!verified || verified.email !== ADMIN_EMAIL) {
      res.json({
        configured: true,
        authorized: false,
        exchange: 'Kraken Spot',
        balances: {},
        openOrders: [],
      });
      return;
    }

    try {
      const [balances, openOrdersObj] = await Promise.all([
        krakenPrivateRequest<Record<string, string>>('/0/private/Balance'),
        krakenPrivateRequest<{ open: Record<string, { descr: { pair: string; type: string; ordertype: string; price: string }; vol: string; status: string }> }>('/0/private/OpenOrders'),
      ]);

      const openOrders = Object.entries(openOrdersObj?.open || {}).map(([txid, info]) => ({
        txid,
        pair: info.descr.pair,
        side: info.descr.type,
        orderType: info.descr.ordertype,
        price: parseFloat(info.descr.price) || 0,
        volume: parseFloat(info.vol) || 0,
        status: info.status,
      }));

      res.json({
        configured: true,
        authorized: true,
        exchange: 'Kraken Spot',
        balances,
        openOrders,
      });
    } catch (err) {
      res.status(502).json({
        configured: true,
        authorized: true,
        exchange: 'Kraken Spot',
        balances: {},
        openOrders: [],
        error: err instanceof Error ? err.message : 'Kraken API request failed',
      });
    }
  });

  app.post('/api/exchange/order', async (req, res) => {
    const verified = await verifyFirebaseUser(req);
    if (!verified || verified.email !== ADMIN_EMAIL) {
      res.status(403).json({ error: 'Authorized exchange owner authentication required.' });
      return;
    }

    const { assetId, side, orderType, quantity, limitPrice } = req.body as {
      assetId?: string;
      side?: 'buy' | 'sell';
      orderType?: 'market' | 'limit';
      quantity?: number;
      limitPrice?: number;
    };

    const meta = CRYPTO_META.find((c) => c.id === assetId);
    if (!meta || !meta.krakenPair) {
      res.status(400).json({ error: 'This pair is not supported on Kraken Spot USD.' });
      return;
    }
    if (!side || (side !== 'buy' && side !== 'sell')) {
      res.status(400).json({ error: 'Invalid order side.' });
      return;
    }
    if (!quantity || quantity <= 0) {
      res.status(400).json({ error: 'Invalid order quantity.' });
      return;
    }

    try {
      const params: Record<string, string> = {
        pair: meta.krakenPair,
        type: side,
        ordertype: orderType === 'limit' ? 'limit' : 'market',
        volume: String(quantity),
      };
      if (orderType === 'limit' && limitPrice && limitPrice > 0) {
        params.price = String(limitPrice);
      }
      const result = await krakenPrivateRequest<{ descr: { order: string }; txid: string[] }>(
        '/0/private/AddOrder',
        params
      );
      res.json({ ok: true, txid: result.txid, description: result.descr?.order || 'Order submitted' });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Kraken order rejected' });
    }
  });

  app.post('/api/exchange/cancel', async (req, res) => {
    const verified = await verifyFirebaseUser(req);
    if (!verified || verified.email !== ADMIN_EMAIL) {
      res.status(403).json({ error: 'Authorized exchange owner authentication required.' });
      return;
    }
    const { txid } = req.body as { txid?: string };
    if (!txid) {
      res.status(400).json({ error: 'Order txid is required.' });
      return;
    }
    try {
      const result = await krakenPrivateRequest<{ count: number }>('/0/private/CancelOrder', { txid });
      res.json({ ok: true, count: result.count });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Cancel failed' });
    }
  });

  app.get('/ads.txt', (_req, res) => {
    const raw = (process.env.VITE_ADSENSE_CLIENT_ID || 'ca-pub-8228982942202142').trim();
    const match = raw.match(/ca-(pub-\d+)/i) || raw.match(/(pub-\d+)/i);
    const pubId = match ? match[1] : 'pub-8228982942202142';
    res.type('text/plain').send(`google.com, ${pubId}, DIRECT, f08c47fec0942fa0\n`);
  });

  return app;
}

async function startServer() {
  const app = await createApp();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Tracker server listening on http://0.0.0.0:${PORT}`);
  });
}

const isDirectEntry =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectEntry && !process.env.VERCEL) {
  startServer();
}
