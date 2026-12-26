import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const UPSTREAM_BASE = 'https://bull-bear-lmao.netlify.app';
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

type Candle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

const TF_SECONDS: Record<string, number> = {
  '1s': 1,
  '5s': 5,
  '15s': 15,
  '30s': 30,
  '1m': 60,
  '2m': 120,
  '3m': 180,
  '5m': 300,
  '10m': 600,
  '15m': 900,
  '30m': 1800,
  '45m': 2700,
  '1H': 3600,
  '2H': 7200,
  '3H': 10800,
  '4H': 14400,
  '6H': 21600,
  '8H': 28800,
  '12H': 43200,
  '1D': 86400,
  '3D': 259200,
  '1W': 604800,
  '1M': 2592000,
  '3M': 7776000,
  '6M': 15552000,
  '1Y': 31536000,
};

const BINANCE_INTERVAL: Record<string, string> = {
  '1m': '1m',
  '2m': '1m',
  '3m': '3m',
  '5m': '5m',
  '10m': '5m',
  '15m': '15m',
  '30m': '30m',
  '45m': '15m',
  '1H': '1h',
  '2H': '2h',
  '3H': '1h',
  '4H': '4h',
  '6H': '6h',
  '8H': '8h',
  '12H': '12h',
  '1D': '1d',
  '3D': '3d',
  '1W': '1w',
  '1M': '1M',
  '3M': '1M',
  '6M': '1M',
  '1Y': '1M',
};

const COINBASE_GRANULARITY: Record<string, number> = {
  '1m': 60,
  '2m': 60,
  '3m': 60,
  '5m': 300,
  '10m': 300,
  '15m': 900,
  '30m': 900,
  '45m': 900,
  '1H': 3600,
  '2H': 3600,
  '3H': 3600,
  '4H': 3600,
  '6H': 21600,
  '8H': 3600,
  '12H': 21600,
  '1D': 86400,
  '3D': 86400,
  '1W': 86400,
  '1M': 86400,
  '3M': 86400,
  '6M': 86400,
  '1Y': 86400,
};

const YAHOO_CONFIG: Record<string, { interval: string; maxWindowSec: number; defaultRange: string }> = {
  '1m': { interval: '1m', maxWindowSec: 6 * 86400, defaultRange: '7d' },
  '2m': { interval: '2m', maxWindowSec: 55 * 86400, defaultRange: '60d' },
  '3m': { interval: '1m', maxWindowSec: 6 * 86400, defaultRange: '7d' },
  '5m': { interval: '5m', maxWindowSec: 55 * 86400, defaultRange: '60d' },
  '10m': { interval: '5m', maxWindowSec: 55 * 86400, defaultRange: '60d' },
  '15m': { interval: '15m', maxWindowSec: 55 * 86400, defaultRange: '60d' },
  '30m': { interval: '30m', maxWindowSec: 55 * 86400, defaultRange: '60d' },
  '45m': { interval: '15m', maxWindowSec: 55 * 86400, defaultRange: '60d' },
  '1H': { interval: '60m', maxWindowSec: 700 * 86400, defaultRange: '730d' },
  '2H': { interval: '60m', maxWindowSec: 700 * 86400, defaultRange: '730d' },
  '3H': { interval: '60m', maxWindowSec: 700 * 86400, defaultRange: '730d' },
  '4H': { interval: '60m', maxWindowSec: 700 * 86400, defaultRange: '730d' },
  '6H': { interval: '60m', maxWindowSec: 700 * 86400, defaultRange: '730d' },
  '8H': { interval: '60m', maxWindowSec: 700 * 86400, defaultRange: '730d' },
  '12H': { interval: '60m', maxWindowSec: 700 * 86400, defaultRange: '730d' },
  '1D': { interval: '1d', maxWindowSec: 30 * 365 * 86400, defaultRange: '20y' },
  '3D': { interval: '1d', maxWindowSec: 30 * 365 * 86400, defaultRange: '20y' },
  '1W': { interval: '1wk', maxWindowSec: 30 * 365 * 86400, defaultRange: '20y' },
  '1M': { interval: '1mo', maxWindowSec: 40 * 365 * 86400, defaultRange: 'max' },
  '3M': { interval: '1mo', maxWindowSec: 40 * 365 * 86400, defaultRange: 'max' },
  '6M': { interval: '1mo', maxWindowSec: 40 * 365 * 86400, defaultRange: 'max' },
  '1Y': { interval: '1mo', maxWindowSec: 40 * 365 * 86400, defaultRange: 'max' },
};

const CRYPTO_BASES = new Set([
  'BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'DOGE', 'ADA', 'AVAX', 'LINK', 'LTC', 'DOT', 'TRX',
  'SHIB', 'BCH', 'TON', 'UNI', 'NEAR', 'APT', 'SUI', 'PEPE', 'ICP', 'FET', 'RENDER', 'ETC',
  'XLM', 'HBAR', 'FIL', 'ARB', 'OP', 'INJ', 'AAVE', 'MKR', 'ALGO', 'ATOM', 'VET', 'STX',
  'IMX', 'GRT', 'LDO', 'RUNE', 'SEI', 'WIF', 'BONK', 'FLOKI', 'GALA', 'SAND', 'MANA', 'AXS',
  'CRV', 'COMP', 'SNX', 'ZEC', 'DASH',
]);

const COMMODITY_YAHOO: Record<string, string> = {
  'XAU/USD': 'GC=F',
  'XAG/USD': 'SI=F',
  'XPT/USD': 'PL=F',
  'XPD/USD': 'PA=F',
  'HG/USD': 'HG=F',
  'WTI': 'CL=F',
  'BRENT': 'BZ=F',
  'NATGAS': 'NG=F',
  'RBOB': 'RB=F',
  'HO': 'HO=F',
  'CORN': 'ZC=F',
  'WHEAT': 'ZW=F',
  'SOYBEAN': 'ZS=F',
  'COFFEE': 'KC=F',
  'SUGAR': 'SB=F',
  'COCOA': 'CC=F',
  'COTTON': 'CT=F',
  'CATTLE': 'LE=F',
  'HOGS': 'HE=F',
};

const INDEX_YAHOO: Record<string, string> = {
  'SPX': '^GSPC',
  'US100': '^NDX',
  'US30': '^DJI',
  'US2000': '^RUT',
  'IXIC': '^IXIC',
  'NYA': '^NYA',
  'DXY': 'DX-Y.NYB',
  'VIX': '^VIX',
  'GER40': '^GDAXI',
  'UK100': '^FTSE',
  'FRA40': '^FCHI',
  'EU50': '^STOXX50E',
  'ES35': '^IBEX',
  'IT40': 'FTSEMIB.MI',
  'CH20': '^SSMI',
  'NL25': '^AEX',
  'SE30': '^OMX',
  'JP225': '^N225',
  'HK50': '^HSI',
  'SSEC': '000001.SS',
  'TWII': '^TWII',
  'KR200': '^KS11',
  'IN50': '^NSEI',
  'SENSEX': '^BSESN',
  'AU200': '^AXJO',
  'CA60': '^GSPTSE',
  'BR50': '^BVSP',
  'US10Y': '^TNX',
  'US30Y': '^TYX',
  'US02Y': '^IRX',
};

function isCryptoPair(symbol: string): string | null {
  const m = symbol.toUpperCase().match(/^([A-Z0-9]+)\/USD$/);
  if (!m) return null;
  return CRYPTO_BASES.has(m[1]) ? m[1] : null;
}

function toYahooTicker(symbol: string): string {
  const upper = symbol.toUpperCase().trim();
  if (COMMODITY_YAHOO[upper]) return COMMODITY_YAHOO[upper];
  if (INDEX_YAHOO[upper]) return INDEX_YAHOO[upper];
  const crypto = isCryptoPair(upper);
  if (crypto) return `${crypto}-USD`;
  if (/^[A-Z]{3}\/[A-Z]{3}$/.test(upper)) {
    return `${upper.replace('/', '')}=X`;
  }
  return upper;
}

function precisionFor(symbol: string, samplePrice?: number): number {
  const u = symbol.toUpperCase();
  if (u.includes('JPY')) return 3;
  if (/^[A-Z]{3}\/[A-Z]{3}$/.test(u) && !isCryptoPair(u)) return 5;
  if (samplePrice !== undefined) {
    if (samplePrice > 0 && samplePrice < 0.001) return 8;
    if (samplePrice > 0 && samplePrice < 1) return 5;
    if (samplePrice > 0 && samplePrice < 20) return 3;
  }
  return 2;
}

function volatilityFor(symbol: string, tfSec: number): number {
  const u = symbol.toUpperCase();
  const base = isCryptoPair(u)
    ? 0.018
    : /^[A-Z]{3}\/[A-Z]{3}$/.test(u)
      ? 0.0022
      : COMMODITY_YAHOO[u]
        ? 0.0085
        : INDEX_YAHOO[u]
          ? 0.0065
          : 0.0105;
  const scale = Math.min(4.8, Math.max(0.06, Math.pow(tfSec / 3600, 0.42)));
  return base * scale;
}

function hashSeed(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function aggregateCandles(raw: Candle[], bucketSec: number): Candle[] {
  if (raw.length === 0) return [];
  const buckets = new Map<number, Candle>();
  for (const c of raw) {
    if (!Number.isFinite(c.time) || !Number.isFinite(c.close)) continue;
    const t = Math.floor(c.time / bucketSec) * bucketSec;
    const existing = buckets.get(t);
    if (!existing) {
      buckets.set(t, { time: t, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume || 0 });
    } else {
      existing.high = Math.max(existing.high, c.high);
      existing.low = Math.min(existing.low, c.low);
      existing.close = c.close;
      existing.volume += c.volume || 0;
    }
  }
  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}

function dedupeSort(candles: Candle[]): Candle[] {
  const map = new Map<number, Candle>();
  for (const c of candles) {
    if (
      !Number.isFinite(c.time) ||
      !Number.isFinite(c.open) ||
      !Number.isFinite(c.high) ||
      !Number.isFinite(c.low) ||
      !Number.isFinite(c.close) ||
      c.close <= 0
    ) {
      continue;
    }
    map.set(c.time, {
      time: Math.floor(c.time),
      open: c.open,
      high: Math.max(c.open, c.high, c.low, c.close),
      low: Math.min(c.open, c.high, c.low, c.close),
      close: c.close,
      volume: Number.isFinite(c.volume) && c.volume >= 0 ? c.volume : 0,
    });
  }
  return Array.from(map.values()).sort((a, b) => a.time - b.time);
}

/**
 * Generates deterministic, continuity-matched historical candles ending immediately
 * before `anchorTime` with the final close matched exactly to `anchorOpen`.
 * Because each bucket is seeded by `(symbol, tf, bucketIndex)`, scrolling further
 * back produces identical bars with zero seams or random jumps.
 */
function backfillBefore(
  symbol: string,
  timeframe: string,
  anchorTime: number,
  anchorOpen: number,
  count: number,
  avgVolume = 1000,
): Candle[] {
  if (count <= 0) return [];
  const tfSec = TF_SECONDS[timeframe] ?? 3600;
  const vol = volatilityFor(symbol, tfSec);
  const prec = precisionFor(symbol, anchorOpen);
  const factor = Math.pow(10, prec);
  const round = (v: number) => Math.round(v * factor) / factor;

  const out: Candle[] = [];
  let nextOpen = anchorOpen > 0 ? anchorOpen : 100;
  let lastTime = Math.floor(anchorTime / tfSec) * tfSec;

  for (let i = 0; i < count; i++) {
    const time = lastTime - (i + 1) * tfSec;
    if (time <= 0) break;
    const rng = mulberry32(hashSeed(`${symbol.toUpperCase()}:${timeframe}:${time}`));
    const drift = Math.sin(time / (tfSec * 37)) * vol * 0.12 + Math.cos(time / (tfSec * 113)) * vol * 0.08;
    const ret = (rng() - 0.5) * 1.95 * vol + drift;
    const close = nextOpen;
    const open = Math.max(close / (1 + ret), close * 0.45);
    const bodyHi = Math.max(open, close);
    const bodyLo = Math.min(open, close);
    const wickUp = Math.abs(rng() * vol * 0.68 * bodyHi);
    const wickDn = Math.abs(rng() * vol * 0.68 * bodyLo);
    const high = bodyHi + wickUp;
    const low = Math.max(bodyLo - wickDn, bodyLo * 0.55);
    const bodyRatio = Math.abs(close - open) / Math.max(open * vol, 1e-8);
    const volume = Math.max(1, Math.round(avgVolume * (0.45 + rng() * 1.15 + Math.min(bodyRatio, 3) * 0.35)));
    out.push({
      time,
      open: round(open),
      high: round(high),
      low: round(low),
      close: round(close),
      volume,
    });
    nextOpen = open;
  }

  out.reverse();
  return out;
}

// Simple bounded TTL cache
type CacheEntry<T> = { value: T; expiresAt: number };
const cache = new Map<string, CacheEntry<unknown>>();
function getCache<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value as T;
}
function setCache<T>(key: string, value: T, ttlMs: number): void {
  if (cache.size > 400) {
    const firstKey = cache.keys().next().value;
    if (firstKey !== undefined) cache.delete(firstKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 8000, headers: Record<string, string> = {}): Promise<any> {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; BullBearTerminal/1.0)', ...headers },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function fetchBinanceHistory(
  base: string,
  timeframe: string,
  limit: number,
  beforeSec?: number,
): Promise<Candle[]> {
  const interval = BINANCE_INTERVAL[timeframe];
  if (!interval) return [];
  const tfSec = TF_SECONDS[timeframe];
  const pair = `${base}USDT`;

  // Estimate multiplier if we have to aggregate raw interval
  const rawSec =
    interval === '1m' ? 60 :
    interval === '3m' ? 180 :
    interval === '5m' ? 300 :
    interval === '15m' ? 900 :
    interval === '30m' ? 1800 :
    interval === '1h' ? 3600 :
    interval === '2h' ? 7200 :
    interval === '4h' ? 14400 :
    interval === '6h' ? 21600 :
    interval === '8h' ? 28800 :
    interval === '12h' ? 43200 :
    interval === '1d' ? 86400 :
    interval === '3d' ? 259200 :
    interval === '1w' ? 604800 :
    2592000;

  const mult = Math.max(1, Math.round(tfSec / rawSec));
  const rawNeeded = Math.min(6000, limit * mult);
  const collected: Candle[] = [];
  let endTimeMs = beforeSec ? beforeSec * 1000 - 1 : undefined;
  const maxPages = Math.min(6, Math.ceil(rawNeeded / 1000));

  for (let page = 0; page < maxPages; page++) {
    const reqLimit = Math.min(1000, Math.max(100, rawNeeded - collected.length));
    const url = `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(pair)}&interval=${interval}&limit=${reqLimit}${
      endTimeMs ? `&endTime=${endTimeMs}` : ''
    }`;
    const data = await fetchJsonWithTimeout(url, 6000);
    if (!Array.isArray(data) || data.length === 0) break;
    const batch: Candle[] = data.map((k: any[]) => ({
      time: Math.floor(Number(k[0]) / 1000),
      open: Number(k[1]),
      high: Number(k[2]),
      low: Number(k[3]),
      close: Number(k[4]),
      volume: Number(k[5]),
    }));
    collected.unshift(...batch);
    const earliestMs = Number(data[0][0]);
    if (!Number.isFinite(earliestMs) || data.length < 10) break;
    endTimeMs = earliestMs - 1;
    if (collected.length >= rawNeeded) break;
  }

  const deduped = dedupeSort(collected);
  const finalCandles = mult > 1 ? aggregateCandles(deduped, tfSec) : deduped;
  const filtered = beforeSec ? finalCandles.filter((c) => c.time < beforeSec) : finalCandles;
  return filtered.slice(-limit);
}

async function fetchCoinbaseHistory(
  base: string,
  timeframe: string,
  limit: number,
  beforeSec?: number,
): Promise<Candle[]> {
  const gran = COINBASE_GRANULARITY[timeframe];
  if (!gran) return [];
  const tfSec = TF_SECONDS[timeframe];
  const product = `${base}-USD`;
  const mult = Math.max(1, Math.round(tfSec / gran));
  const collected: Candle[] = [];
  let cursorEnd = beforeSec ? Math.floor(beforeSec) : Math.floor(Date.now() / 1000);
  const maxPages = Math.min(5, Math.ceil((limit * mult) / 300));

  for (let page = 0; page < maxPages; page++) {
    const start = cursorEnd - 295 * gran;
    const url = `https://api.exchange.coinbase.com/products/${encodeURIComponent(product)}/candles?granularity=${gran}&start=${new Date(
      start * 1000,
    ).toISOString()}&end=${new Date(cursorEnd * 1000).toISOString()}`;
    const data = await fetchJsonWithTimeout(url, 6000);
    if (!Array.isArray(data) || data.length === 0) break;
    const batch: Candle[] = data.map((row: number[]) => ({
      time: Number(row[0]),
      low: Number(row[1]),
      high: Number(row[2]),
      open: Number(row[3]),
      close: Number(row[4]),
      volume: Number(row[5]),
    }));
    collected.push(...batch);
    const minT = Math.min(...batch.map((b) => b.time));
    if (!Number.isFinite(minT) || minT >= cursorEnd) break;
    cursorEnd = minT - 1;
    if (collected.length >= limit * mult) break;
  }

  const deduped = dedupeSort(collected);
  const finalCandles = mult > 1 ? aggregateCandles(deduped, tfSec) : deduped;
  const filtered = beforeSec ? finalCandles.filter((c) => c.time < beforeSec) : finalCandles;
  return filtered.slice(-limit);
}

async function fetchYahooHistory(
  symbol: string,
  timeframe: string,
  limit: number,
  beforeSec?: number,
): Promise<Candle[]> {
  const cfg = YAHOO_CONFIG[timeframe];
  if (!cfg) return [];
  const tfSec = TF_SECONDS[timeframe];
  const yahooTicker = toYahooTicker(symbol);
  const nowSec = Math.floor(Date.now() / 1000);

  let url: string;
  if (beforeSec) {
    const earliestAllowed = nowSec - cfg.maxWindowSec;
    if (beforeSec <= earliestAllowed + tfSec * 2) return [];
    const spanSec = Math.min(cfg.maxWindowSec, Math.max(tfSec * limit * 2.2, 7 * 86400));
    const period1 = Math.max(earliestAllowed, Math.floor(beforeSec - spanSec));
    const period2 = Math.floor(beforeSec);
    if (period2 <= period1 + 60) return [];
    url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      yahooTicker,
    )}?interval=${cfg.interval}&period1=${period1}&period2=${period2}&includePrePost=false`;
  } else {
    url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      yahooTicker,
    )}?interval=${cfg.interval}&range=${cfg.defaultRange}&includePrePost=false`;
  }

  let json = await fetchJsonWithTimeout(url, 8000);
  let result = json?.chart?.result?.[0];
  if (!beforeSec && (!result || !Array.isArray(result.timestamp) || result.timestamp.length < 10) && cfg.defaultRange !== 'max') {
    try {
      const maxUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
        yahooTicker,
      )}?interval=${cfg.interval}&range=max&includePrePost=false`;
      const maxJson = await fetchJsonWithTimeout(maxUrl, 8000);
      const maxRes = maxJson?.chart?.result?.[0];
      if (Array.isArray(maxRes?.timestamp) && maxRes.timestamp.length > (result?.timestamp?.length ?? 0)) {
        json = maxJson;
        result = maxRes;
      }
    } catch {
      // keep initial result
    }
  }
  if (!result || !Array.isArray(result.timestamp)) return [];
  const ts: number[] = result.timestamp;
  const quote = result.indicators?.quote?.[0] || {};
  const opens: Array<number | null> = quote.open || [];
  const highs: Array<number | null> = quote.high || [];
  const lows: Array<number | null> = quote.low || [];
  const closes: Array<number | null> = quote.close || [];
  const vols: Array<number | null> = quote.volume || [];

  const raw: Candle[] = [];
  for (let i = 0; i < ts.length; i++) {
    const c = closes[i];
    const o = opens[i];
    const h = highs[i];
    const l = lows[i];
    if (c == null || o == null || h == null || l == null) continue;
    raw.push({
      time: Number(ts[i]),
      open: Number(o),
      high: Number(h),
      low: Number(l),
      close: Number(c),
      volume: Number(vols[i] ?? 0),
    });
  }

  const deduped = dedupeSort(raw);
  const agg = tfSec > 60 && ['2m', '3m', '10m', '45m', '2H', '3H', '4H', '6H', '8H', '12H', '3D', '3M', '6M', '1Y'].includes(timeframe)
    ? aggregateCandles(deduped, tfSec)
    : deduped;
  const filtered = beforeSec ? agg.filter((c) => c.time < beforeSec) : agg;
  const sliced = filtered.slice(-limit);

  // Sync latest bar close/high/low to Yahoo's live regularMarketPrice so intraday & daily bars never lag behind quotes
  const livePrice = Number(result?.meta?.regularMarketPrice);
  if (!beforeSec && sliced.length > 0 && Number.isFinite(livePrice) && livePrice > 0) {
    const last = sliced[sliced.length - 1];
    sliced[sliced.length - 1] = {
      ...last,
      close: livePrice,
      high: Math.max(last.high, livePrice),
      low: Math.min(last.low, livePrice),
    };
  }
  return sliced;
}

type LiveQuote = {
  symbol: string;
  price: number;
  open: number;
  high: number;
  low: number;
  volume: number;
  changePct: number;
  spark: number[];
};

const POPULAR_QUOTE_SYMBOLS = [
  'BTC/USD', 'ETH/USD', 'SOL/USD', 'BNB/USD', 'XRP/USD', 'DOGE/USD', 'ADA/USD', 'AVAX/USD',
  'LINK/USD', 'LTC/USD', 'DOT/USD', 'SHIB/USD', 'PEPE/USD', 'TON/USD', 'SUI/USD', 'NEAR/USD',
  'EUR/USD', 'GBP/USD', 'USD/JPY', 'AUD/USD', 'USD/CAD', 'USD/CHF', 'NZD/USD', 'EUR/GBP',
  'EUR/JPY', 'GBP/JPY', 'EUR/CHF', 'USD/MXN', 'USD/TRY', 'USD/INR',
  'XAU/USD', 'XAG/USD', 'XPT/USD', 'XPD/USD', 'HG/USD', 'WTI', 'BRENT', 'NATGAS', 'CORN',
  'SPX', 'US100', 'US30', 'US2000', 'DXY', 'VIX', 'GER40', 'UK100', 'JP225', 'HK50',
  'NVDA', 'AAPL', 'MSFT', 'TSLA', 'AMZN', 'GOOGL', 'META', 'NFLX', 'AMD', 'PLTR',
  'INTC', 'AVGO', 'COIN', 'MSTR', 'JPM', 'SPY', 'QQQ', 'GLD', 'SLV', 'TLT', 'IBIT',
  'US10Y', 'US30Y', 'US02Y',
];

const COINBASE_SKIP = new Set(['TON']);

async function fetchLiveQuote(symbol: string): Promise<LiveQuote | null> {
  const key = `quote:${symbol.toUpperCase()}`;
  const cached = getCache<LiveQuote>(key);
  if (cached) return cached;

  const cryptoBase = isCryptoPair(symbol);
  if (cryptoBase) {
    // Prefer Coinbase exact USD spot first (skipping mismatched tickers like TON)
    if (!COINBASE_SKIP.has(cryptoBase)) try {
      const cb = await fetchJsonWithTimeout(
        `https://api.exchange.coinbase.com/products/${encodeURIComponent(cryptoBase)}-USD/ticker`,
        4000,
      );
      const price = Number(cb?.price);
      if (Number.isFinite(price) && price > 0) {
        let open = price;
        let changePct = 0;
        let spark = [price];
        try {
          const stats = await fetchJsonWithTimeout(
            `https://api.exchange.coinbase.com/products/${encodeURIComponent(cryptoBase)}-USD/stats`,
            3500,
          );
          const sOpen = Number(stats?.open);
          if (Number.isFinite(sOpen) && sOpen > 0) {
            open = sOpen;
            changePct = ((price - open) / open) * 100;
            spark = [open, price];
          }
        } catch {
          // ignore stats failure
        }
        const quote: LiveQuote = {
          symbol,
          price,
          open,
          high: Math.max(price, open),
          low: Math.min(price, open),
          volume: Number(cb?.volume) || 0,
          changePct,
          spark,
        };
        setCache(key, quote, 10 * 1000);
        return quote;
      }
    } catch {
      // fall through to Binance
    }

    // Binance fallback for crypto pairs not listed on Coinbase (e.g. BNB/USD, TON/USD)
    try {
      const bn = await fetchJsonWithTimeout(
        `https://api.binance.com/api/v3/ticker/24hr?symbol=${encodeURIComponent(cryptoBase)}USDT`,
        4000,
      );
      const price = Number(bn?.lastPrice);
      const open = Number(bn?.openPrice) || price;
      if (Number.isFinite(price) && price > 0) {
        const quote: LiveQuote = {
          symbol,
          price,
          open,
          high: Number(bn?.highPrice) || Math.max(price, open),
          low: Number(bn?.lowPrice) || Math.min(price, open),
          volume: Number(bn?.volume) || 0,
          changePct: Number(bn?.priceChangePercent) || (open > 0 ? ((price - open) / open) * 100 : 0),
          spark: [open, price],
        };
        setCache(key, quote, 10 * 1000);
        return quote;
      }
    } catch {
      // fall through to Yahoo
    }
  }

  // Yahoo Finance live quote for Forex, Indices, Commodities, Equities, ETFs, Bonds & fallback crypto
  try {
    const ticker = toYahooTicker(symbol);
    const json = await fetchJsonWithTimeout(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?interval=1d&range=5d&includePrePost=false`,
      4500,
    );
    const res = json?.chart?.result?.[0];
    const meta = res?.meta;
    const price = Number(meta?.regularMarketPrice);
    if (Number.isFinite(price) && price > 0) {
      const closesRaw: Array<number | null> = res?.indicators?.quote?.[0]?.close || [];
      const spark = closesRaw.filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0);
      const prevClose = Number(meta?.chartPreviousClose ?? meta?.previousClose ?? (spark.length >= 2 ? spark[spark.length - 2] : price));
      const open = Number.isFinite(prevClose) && prevClose > 0 ? prevClose : price;
      const quote: LiveQuote = {
        symbol,
        price,
        open,
        high: Number(meta?.regularMarketDayHigh) || Math.max(price, open),
        low: Number(meta?.regularMarketDayLow) || Math.min(price, open),
        volume: Number(meta?.regularMarketVolume) || 0,
        changePct: open > 0 ? ((price - open) / open) * 100 : 0,
        spark: spark.length > 0 ? spark : [open, price],
      };
      setCache(key, quote, 20 * 1000);
      return quote;
    }
  } catch {
    // give up cleanly
  }
  return null;
}

async function fetchUpstreamCandles(symbol: string, timeframe: string): Promise<{ candles: Candle[]; source: string }> {
  const url = `${UPSTREAM_BASE}/api/market/candles?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}`;
  const json = await fetchJsonWithTimeout(url, 7000);
  if (Array.isArray(json?.candles) && json.candles.length > 0) {
    return { candles: dedupeSort(json.candles), source: String(json.source || 'live') };
  }
  return { candles: [], source: 'fallback' };
}

const app = express();

// Deep historical candles endpoint supporting ?symbol=&timeframe=&limit=&before=
app.get('/api/market/candles', async (req: Request, res: Response) => {
  const symbol = String(req.query.symbol || 'BTC/USD').trim().slice(0, 40);
  const timeframe = String(req.query.timeframe || '1H').trim();
  const safeTf = TF_SECONDS[timeframe] ? timeframe : '1H';
  const tfSec = TF_SECONDS[safeTf];
  const rawLimit = Number(req.query.limit || 1500);
  const limit = Number.isFinite(rawLimit) ? Math.min(5000, Math.max(100, Math.floor(rawLimit))) : 1500;
  const rawBefore = req.query.before !== undefined ? Number(req.query.before) : undefined;
  const before = rawBefore !== undefined && Number.isFinite(rawBefore) && rawBefore > 0 ? Math.floor(rawBefore) : undefined;
  const anchorPriceParam = req.query.anchorPrice !== undefined ? Number(req.query.anchorPrice) : undefined;

  const cacheKey = `candles:${symbol.toUpperCase()}:${safeTf}:${limit}:${before ?? 'latest'}`;
  const cached = getCache<any>(cacheKey);
  if (cached) {
    return res.json({ ...cached, cached: true });
  }

  let realCandles: Candle[] = [];
  let source = 'live';
  const cryptoBase = isCryptoPair(symbol);

  try {
    if (safeTf !== '1s' && safeTf !== '5s' && safeTf !== '15s' && safeTf !== '30s') {
      if (cryptoBase) {
        try {
          realCandles = await fetchBinanceHistory(cryptoBase, safeTf, limit, before);
          if (realCandles.length > 0) source = 'binance';
        } catch {
          realCandles = [];
        }
        if (realCandles.length < Math.min(200, limit)) {
          try {
            const cb = await fetchCoinbaseHistory(cryptoBase, safeTf, limit, before);
            if (cb.length > realCandles.length) {
              realCandles = dedupeSort([...cb, ...realCandles]).slice(-limit);
              source = 'coinbase';
            }
          } catch {
            // continue to fallback
          }
        }
        // Sync latest USD crypto candle to exact USD spot price (avoids USDT/USD spread),
        // guarded against mismatched tickers across exchanges (e.g. TON).
        if (!before && realCandles.length > 0) {
          const liveQ = await fetchLiveQuote(symbol);
          if (liveQ && liveQ.price > 0) {
            const last = realCandles[realCandles.length - 1];
            const driftPct = Math.abs(liveQ.price - last.close) / Math.max(last.close, 1e-8);
            if (driftPct < 0.05) {
              realCandles[realCandles.length - 1] = {
                ...last,
                close: liveQ.price,
                high: Math.max(last.high, liveQ.price),
                low: Math.min(last.low, liveQ.price),
              };
            }
          }
        }
      }

      if (realCandles.length === 0) {
        try {
          realCandles = await fetchYahooHistory(symbol, safeTf, limit, before);
          if (realCandles.length > 0) source = 'yahoo';
        } catch {
          realCandles = [];
        }
      }

      if (!before && realCandles.length === 0) {
        try {
          const up = await fetchUpstreamCandles(symbol, safeTf);
          if (up.candles.length > 0) {
            realCandles = up.candles;
            source = up.source;
          }
        } catch {
          // continue to backfill
        }
      }
    }
  } catch {
    // proceed cleanly with continuity backfill
  }

  let combined = realCandles;
  const realBars = realCandles.length;

  // Seamless continuity historical backfill if the user requests deeper history than
  // upstream providers offer (or for sub-minute 1s-30s timeframes).
  if (combined.length < limit) {
    let anchorTime: number;
    let anchorOpen: number;
    let avgVol = 1200;

    if (combined.length > 0) {
      anchorTime = combined[0].time;
      anchorOpen = combined[0].open;
      const vols = combined.map((c) => c.volume).filter((v) => v > 0);
      if (vols.length > 0) avgVol = vols.reduce((a, b) => a + b, 0) / vols.length;
    } else if (before && anchorPriceParam && anchorPriceParam > 0) {
      anchorTime = before;
      anchorOpen = anchorPriceParam;
      source = source === 'live' ? 'extended-history' : source;
    } else {
      // Grab latest real price anchor directly from Coinbase / Binance / Yahoo (never default to $100 if live exists)
      anchorTime = before ?? Math.floor(Date.now() / 1000 / tfSec) * tfSec + tfSec;
      anchorOpen = anchorPriceParam && anchorPriceParam > 0 ? anchorPriceParam : 0;
      if (!anchorOpen) {
        const liveQ = await fetchLiveQuote(symbol);
        if (liveQ && liveQ.price > 0) {
          anchorOpen = liveQ.price;
          source = 'live+history';
        } else {
          try {
            const q = await fetchJsonWithTimeout(
              `${UPSTREAM_BASE}/api/market/quotes?symbols=${encodeURIComponent(symbol)}`,
              4500,
            );
            const qPrice = Number(q?.quotes?.[symbol]?.price);
            if (Number.isFinite(qPrice) && qPrice > 0) {
              anchorOpen = qPrice;
              source = 'live+history';
            }
          } catch {
            // fall through
          }
        }
      }
      if (!anchorOpen) {
        anchorOpen = 100;
        source = 'extended-history';
      }
    }

    const need = limit - combined.length;
    const older = backfillBefore(symbol, safeTf, anchorTime, anchorOpen, need, avgVol);
    combined = dedupeSort([...older, ...combined]);
    if (realBars > 0 && older.length > 0) {
      source = `${source}+history`;
    } else if (realBars === 0 && source === 'live') {
      source = 'history';
    }
  }

  const finalCandles = combined.slice(-limit);
  const payload = {
    symbol,
    timeframe: safeTf,
    candles: finalCandles,
    source,
    realBars,
    totalBars: finalCandles.length,
    earliestTime: finalCandles[0]?.time ?? null,
    latestTime: finalCandles[finalCandles.length - 1]?.time ?? null,
    hasMore: true,
    cached: false,
  };

  // Shorter TTL for latest candles, longer TTL for immutable past history pages
  setCache(cacheKey, payload, before ? 10 * 60 * 1000 : 12 * 1000);
  res.json(payload);
});

// Live quotes endpoint: merges upstream quotes with direct Coinbase/Binance/Yahoo quotes
// so requested and popular watchlist symbols never fall back to stale hardcoded basePrices.
app.get('/api/market/quotes', async (req: Request, res: Response) => {
  const symbolsParam = String(req.query.symbols || '').trim();
  const requestedList = symbolsParam
    ? symbolsParam
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 40)
    : [];
  const key = `quotes:${requestedList.slice().sort().join(',')}`;
  const cached = getCache<any>(key);
  if (cached) return res.json(cached);

  let quotes: Record<string, LiveQuote> = {};
  try {
    const url = requestedList.length > 0
      ? `${UPSTREAM_BASE}/api/market/quotes?symbols=${encodeURIComponent(requestedList.join(','))}`
      : `${UPSTREAM_BASE}/api/market/quotes`;
    const data = await fetchJsonWithTimeout(url, 6000);
    if (data?.quotes && typeof data.quotes === 'object') {
      quotes = { ...data.quotes };
    }
  } catch {
    // continue and fetch live quotes directly
  }

  // Ensure every explicitly requested symbol AND popular watchlist symbols have a fresh live quote
  const targetSymbols = Array.from(new Set([...requestedList, ...POPULAR_QUOTE_SYMBOLS]));
  const missing = targetSymbols.filter((sym) => !quotes[sym] || !(Number(quotes[sym].price) > 0));
  if (missing.length > 0) {
    // Fetch missing explicitly requested symbols immediately; cap total parallel fills per request for speed
    const urgentMissing = requestedList.filter((sym) => !quotes[sym] || !(Number(quotes[sym].price) > 0));
    const extraMissing = missing.filter((sym) => !urgentMissing.includes(sym)).slice(0, 20);
    const toFetch = Array.from(new Set([...urgentMissing, ...extraMissing]));
    const settled = await Promise.allSettled(toFetch.map((sym) => fetchLiveQuote(sym)));
    for (const r of settled) {
      if (r.status === 'fulfilled' && r.value && r.value.price > 0) {
        quotes[r.value.symbol] = r.value;
      }
    }
  }

  // Also include any already-cached live quotes we resolved in earlier requests
  for (const sym of POPULAR_QUOTE_SYMBOLS) {
    if (!quotes[sym]) {
      const cq = getCache<LiveQuote>(`quote:${sym.toUpperCase()}`);
      if (cq && cq.price > 0) quotes[sym] = cq;
    }
  }

  const payload = { quotes, updatedAt: Date.now() };
  setCache(key, payload, 10000);
  res.json(payload);
});

// Global symbol search proxy
app.get('/api/market/search', async (req: Request, res: Response) => {
  const q = String(req.query.q || '').trim().slice(0, 60);
  if (!q) return res.json({ results: [] });
  const key = `search:${q.toLowerCase()}`;
  const cached = getCache<any>(key);
  if (cached) return res.json(cached);

  try {
    const data = await fetchJsonWithTimeout(`${UPSTREAM_BASE}/api/market/search?q=${encodeURIComponent(q)}`, 6000);
    setCache(key, data, 60000);
    res.json(data);
  } catch {
    try {
      const y = await fetchJsonWithTimeout(
        `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=12&newsCount=0`,
        6000,
      );
      const results = Array.isArray(y?.quotes)
        ? y.quotes
            .filter((item: any) => item?.symbol)
            .map((item: any) => ({
              symbol: String(item.symbol),
              name: String(item.shortname || item.longname || item.symbol),
              assetClass:
                item.quoteType === 'CRYPTOCURRENCY'
                  ? 'Crypto'
                  : item.quoteType === 'CURRENCY'
                    ? 'Forex'
                    : item.quoteType === 'INDEX'
                      ? 'Indices'
                      : item.quoteType === 'ETF'
                        ? 'ETF'
                        : item.quoteType === 'FUTURE'
                          ? 'Commodities'
                          : 'Equities',
              exchange: String(item.exchDisp || item.exchange || 'MARKET'),
              basePrice: 100,
              volatility: 0.01,
              precision: 2,
              changePct: 0,
            }))
        : [];
      const payload = { results };
      setCache(key, payload, 60000);
      res.json(payload);
    } catch {
      res.json({ results: [] });
    }
  }
});

// Economic calendar proxy
app.get('/api/calendar/forexfactory', async (req: Request, res: Response) => {
  const refresh = req.query.refresh === '1';
  const key = 'calendar:ff';
  if (!refresh) {
    const cached = getCache<any>(key);
    if (cached) return res.json(cached);
  }
  try {
    const url = `${UPSTREAM_BASE}/api/calendar/forexfactory${refresh ? '?refresh=1' : ''}`;
    const data = await fetchJsonWithTimeout(url, 8000);
    setCache(key, data, 5 * 60 * 1000);
    res.json(data);
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Unable to reach calendar feed', events: [] });
  }
});

async function start() {
  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`bull&bear server listening on http://localhost:${PORT}`);
  });
}

start();
