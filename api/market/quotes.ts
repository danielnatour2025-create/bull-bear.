import { getMarketQuotes } from '../../lib/market.ts';

function pick(v: unknown): string {
  return Array.isArray(v) ? String(v[0] ?? '') : String(v ?? '');
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    const symbols = pick(req.query?.symbols);
    const payload = await getMarketQuotes(symbols);
    res.setHeader('Cache-Control', 'public, s-maxage=5, stale-while-revalidate=10');
    return res.status(200).json(payload);
  } catch (err: any) {
    return res.status(502).json({ error: err?.message || 'Unable to load quotes', quotes: {} });
  }
}
