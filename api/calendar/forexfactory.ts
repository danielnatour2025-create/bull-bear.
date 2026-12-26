import { getCalendarEvents } from '../../lib/market.ts';

function pick(v: unknown): string {
  return Array.isArray(v) ? String(v[0] ?? '') : String(v ?? '');
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    const refresh = pick(req.query?.refresh) === '1';
    const payload = await getCalendarEvents(refresh);
    res.setHeader(
      'Cache-Control',
      refresh ? 'no-store' : 'public, s-maxage=300, stale-while-revalidate=600',
    );
    return res.status(200).json(payload);
  } catch (err: any) {
    return res.status(502).json({ error: err?.message || 'Unable to reach calendar feed', events: [] });
  }
}
