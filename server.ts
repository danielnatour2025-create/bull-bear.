import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getCalendarEvents,
  getMarketCandles,
  getMarketQuotes,
  searchMarketSymbols,
} from './lib/market.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const app = express();

app.get('/api/market/candles', async (req: Request, res: Response) => {
  try {
    const payload = await getMarketCandles({
      symbol: String(req.query.symbol || 'BTC/USD'),
      timeframe: String(req.query.timeframe || '1H'),
      limit: req.query.limit !== undefined ? Number(req.query.limit) : undefined,
      before: req.query.before !== undefined ? Number(req.query.before) : undefined,
      anchorPrice: req.query.anchorPrice !== undefined ? Number(req.query.anchorPrice) : undefined,
    });
    res.json(payload);
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Unable to load candles', candles: [] });
  }
});

app.get('/api/market/quotes', async (req: Request, res: Response) => {
  try {
    const payload = await getMarketQuotes(String(req.query.symbols || ''));
    res.json(payload);
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Unable to load quotes', quotes: {} });
  }
});

app.get('/api/market/search', async (req: Request, res: Response) => {
  try {
    const payload = await searchMarketSymbols(String(req.query.q || ''));
    res.json(payload);
  } catch {
    res.json({ results: [] });
  }
});

app.get('/api/calendar/forexfactory', async (req: Request, res: Response) => {
  try {
    const payload = await getCalendarEvents(req.query.refresh === '1');
    res.json(payload);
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
