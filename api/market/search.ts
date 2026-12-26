import { searchMarketSymbols } from '../../lib/market.ts';

function pick(v: unknown): string {
  return Array.isArray(v) ? String(v[0] ?? '') : String(v ?? '');
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    const q = pick(req.query?.q);
    const payload = await searchMarketSymbols(q);
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120');
    return res.status(200).json(payload);
  } catch {
    return res.status(200).json({ results: [] });
  }
}
