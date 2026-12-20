import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const REFERENCE_PATTERN = /^[A-Za-z0-9_-]{6,80}$/;
const LENCO_VERIFY_BASE_URL = 'https://api.lenco.co/access/v2/collections/status';

interface LencoCollectionData {
  status?: string;
  reference?: string;
  amount?: string | number;
  currency?: string;
  type?: string;
  channel?: string;
  completedAt?: string | null;
}

interface LencoApiResponse {
  status?: boolean;
  message?: string;
  data?: LencoCollectionData;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  // Server-side Lenco payment verification route (secret key stays exclusively on the server)
  app.get('/api/verify-lenco-payment', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');

    const rawReference = typeof req.query.reference === 'string' ? req.query.reference.trim() : '';
    if (!REFERENCE_PATTERN.test(rawReference)) {
      res.status(400).json({
        verified: false,
        status: 'invalid',
        message: 'A valid payment reference is required.',
      });
      return;
    }

    const expectedAmountRaw =
      typeof req.query.expectedAmount === 'string' ? Number(req.query.expectedAmount) : NaN;
    const hasExpectedAmount = Number.isFinite(expectedAmountRaw) && expectedAmountRaw > 0;

    const secretKey = process.env.LENCO_SECRET_KEY?.trim();
    if (!secretKey) {
      res.status(503).json({
        verified: false,
        status: 'unconfigured',
        reference: rawReference,
        message:
          'Server verification is not configured yet. Add LENCO_SECRET_KEY in Settings → Secrets.',
      });
      return;
    }

    try {
      const upstreamUrl = `${LENCO_VERIFY_BASE_URL}/${encodeURIComponent(rawReference)}`;
      const upstreamRes = await fetch(upstreamUrl, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${secretKey}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(10_000),
      });

      const payload = (await upstreamRes.json().catch(() => null)) as LencoApiResponse | null;

      if (!upstreamRes.ok || !payload?.status || !payload.data) {
        res.status(upstreamRes.status >= 400 && upstreamRes.status < 500 ? upstreamRes.status : 502).json({
          verified: false,
          status: 'failed',
          reference: rawReference,
          message: payload?.message || 'Unable to verify this payment reference with Lenco.',
        });
        return;
      }

      const tx = payload.data;
      const txStatus = String(tx.status ?? '').toLowerCase();
      const txCurrency = String(tx.currency ?? '').toUpperCase();
      const txAmount = tx.amount !== undefined ? Number(tx.amount) : NaN;

      const currencyOk = !txCurrency || txCurrency === 'ZMW';
      const amountOk =
        !hasExpectedAmount || (Number.isFinite(txAmount) && txAmount + 0.01 >= expectedAmountRaw);
      const isSuccessful = txStatus === 'successful' && currencyOk && amountOk;

      let message = 'Payment is awaiting confirmation.';
      if (isSuccessful) {
        message = 'Payment verified successfully.';
      } else if (txStatus === 'successful' && (!currencyOk || !amountOk)) {
        message = 'Payment amount or currency did not match the required hold deposit.';
      } else if (txStatus === 'failed') {
        message = 'Payment was declined or failed.';
      }

      res.status(200).json({
        verified: isSuccessful,
        status:
          txStatus === 'successful' && (!currencyOk || !amountOk)
            ? 'mismatch'
            : txStatus || 'pending',
        reference: tx.reference || rawReference,
        amount: Number.isFinite(txAmount) ? txAmount : null,
        currency: txCurrency || 'ZMW',
        channel: tx.type || tx.channel || null,
        completedAt: tx.completedAt ?? null,
        message,
      });
    } catch {
      res.status(502).json({
        verified: false,
        status: 'error',
        reference: rawReference,
        message: 'Could not reach Lenco verification service. Please try again shortly.',
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Chembe's Cars server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
