import { getMarketCandles } from '../../lib/market.ts';

function pick(v: unknown): string {
  return Array.isArray(v) ? String(v[0] ?? '') : String(v ?? '');
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    const symbol = pick(req.query?.symbol) || 'BTC/USD';
    const timeframe = pick(req.query?.timeframe) || '1H';
    const limitRaw = pick(req.query?.limit);
    const beforeRaw = pick(req.query?.before);
    const anchorRaw = pick(req.query?.anchorPrice);

    const payload = await getMarketCandles({
      symbol,
      timeframe,
      limit: limitRaw ? Number(limitRaw) : undefined,
      before: beforeRaw ? Number(beforeRaw) : undefined,
      anchorPrice: anchorRaw ? Number(anchorRaw) : undefined,
    });

    res.setHeader(
      'Cache-Control',
      beforeRaw
        ? 'public, s-maxage=3600, stale-while-revalidate=86400'
        : 'public, s-maxage=5, stale-while-revalidate=10',
    );
    return res.status(200).json(payload);
  } catch (err: any) {
    return res.status(502).json({ error: err?.message || 'Unable to load candles', candles: [] });
  }
}
